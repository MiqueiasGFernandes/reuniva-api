import { randomUUID } from 'node:crypto';
import type { IEmailGatewayPort } from '../../src/module/identity/application/ports/email-gateway.port';
import { PgIdentityAccountRepository } from '../../src/module/identity/infrastructure/pg-identity-account.repository';
import { CryptoAccessTokenAdapter } from '../../src/module/identity/infrastructure/providers/crypto-access-token.adapter';
import { createOrganizationDetailsFixture } from './organization-details.fixture';
import { startOrganizationE2e } from './organization-e2e';

export async function startOrganizationMembershipE2e({ deliveryGateway, worker = false }: { deliveryGateway?: IEmailGatewayPort; worker?: boolean } = {}) {
  const messages: { to: string; subject: string; text: string; idempotencyKey?: string }[] = [];
  const emailGateway: IEmailGatewayPort = {
    async send(message, idempotencyKey) {
      messages.push({ ...message, idempotencyKey });
      await deliveryGateway?.send(message, idempotencyKey);
    },
  };
  const previousInvitationUrl = process.env.IDENTITY_INVITATION_PUBLIC_URL;
  const context = await startOrganizationE2e({ realIdentity: true, accountRecovery: true, organizationMemberships: true, membershipWorker: worker, emailGateway });
  context.clock.time = Date.now();
  process.env.IDENTITY_INVITATION_PUBLIC_URL = context.url;

  try {
    const identities = new PgIdentityAccountRepository(context.pool);
    const tokens = new CryptoAccessTokenAdapter();

    async function createActor(email: string) {
      const accountId = randomUUID();
      const passwordHash = 'fixture-account-without-password-login';
      await context.pool.query(
        `INSERT INTO identity_accounts (id, email, password_hash, state, created_at, updated_at)
         VALUES ($1, $2, $3, 'active', now(), now())`,
        [accountId, email, passwordHash],
      );
      const token = tokens.generate();
      if (!await identities.createSession(accountId, passwordHash, token, context.clock.time)) {
        throw new Error('Could not create organization membership fixture session.');
      }
      return { accountId, email, authorization: `Bearer ${token}` };
    }

    async function createOrganization(actor: Awaited<ReturnType<typeof createActor>>) {
      const response = await fetch(`${context.url}/api/v1/organization-registrations`, {
        method: 'POST',
        headers: {
          Authorization: actor.authorization,
          'Content-Type': 'application/json',
          'Idempotency-Key': randomUUID(),
        },
        body: JSON.stringify({ organization: createOrganizationDetailsFixture(), acceptedTerms: true }),
      });
      if (response.status !== 201) throw new Error(`Could not create organization fixture: HTTP ${response.status}`);
      return (await response.json() as { organizationId: string }).organizationId;
    }

    const administratorA = await createActor('administrator-a@example.test');
    const administratorA2 = await createActor('administrator-a2@example.test');
    const administratorB = await createActor('administrator-b@example.test');
    const invitee = await createActor('invitee@example.test');
    const accountWithoutMembership = await createActor('unlinked-account@example.test');
    const organizationA = await createOrganization(administratorA);
    const organizationB = await createOrganization(administratorB);

    for (const [organizationId, actor] of [
      [organizationA, administratorA], [organizationA, administratorA2], [organizationB, administratorB],
    ] as const) {
      await context.pool.query(
        `INSERT INTO organization_memberships (id, organization_id, account_id, is_administrator, started_at)
         VALUES ($1, $2, $3, true, now())`,
        [randomUUID(), organizationId, actor.accountId],
      );
    }

    return {
      ...context,
      messages,
      administratorA,
      administratorA2,
      administratorB,
      invitee,
      accountWithoutMembership,
      organizationA,
      organizationB,
      async close() {
        try {
          await context.close();
        } finally {
          if (previousInvitationUrl === undefined) delete process.env.IDENTITY_INVITATION_PUBLIC_URL;
          else process.env.IDENTITY_INVITATION_PUBLIC_URL = previousInvitationUrl;
        }
      },
    };
  } catch (error) {
    await context.close();
    if (previousInvitationUrl === undefined) delete process.env.IDENTITY_INVITATION_PUBLIC_URL;
    else process.env.IDENTITY_INVITATION_PUBLIC_URL = previousInvitationUrl;
    throw error;
  }
}
