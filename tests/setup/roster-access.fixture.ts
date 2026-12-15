import { readFile } from 'node:fs/promises';
import { randomUUID } from 'node:crypto';
import { PgIdentityAccountRepository } from '../../src/module/identity/infrastructure/pg-identity-account.repository';
import { CryptoAccessTokenAdapter } from '../../src/module/identity/infrastructure/providers/crypto-access-token.adapter';
import { createOrganizationDetailsFixture } from './organization-details.fixture';
import { startOrganizationE2e } from './organization-e2e';

export async function startRosterAccessE2e({ migrations = true, realDesignation = false }: { migrations?: boolean; realDesignation?: boolean } = {}) {
  const context = await startOrganizationE2e({ realIdentity: true, realDesignation });

  try {
    const identities = new PgIdentityAccountRepository(context.pool);
    const tokens = new CryptoAccessTokenAdapter();

    async function createActor() {
      const accountId = randomUUID();
      await context.pool.query(
        `INSERT INTO identity_accounts (id, email, password_hash, state, created_at, updated_at)
         VALUES ($1, $2, 'fixture-account-without-password-login', 'active', now(), now())`,
        [accountId, `${accountId}@example.test`],
      );
      const token = tokens.generate();
      await identities.createSession(accountId, 'fixture-account-without-password-login', token, Date.now());
      return { accountId, authorization: `Bearer ${token}` };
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
      if (response.status !== 201) {
        throw new Error(`Could not create organization fixture: HTTP ${response.status}`);
      }
      const { organizationId } = await response.json() as { organizationId: string };
      return organizationId;
    }

    const adminA = await createActor();
    const adminB = await createActor();
    const secretary = await createActor();
    const secretaryB = await createActor();
    const reader = await createActor();
    const churchA = await createOrganization(adminA);
    const churchB = await createOrganization(adminB);

    if (migrations) {
      for (const migration of ['003_create_organization_memberships.sql', '004_create_roster_access.sql', '006_roster_membership_end_audit.sql', '007_organization_membership_revocation_audit.sql']) {
        await context.pool.query(await readFile(`database/migrations/${migration}`, 'utf8'));
      }
      for (const [organizationId, actor, isAdministrator] of [
        [churchA, adminA, true],
        [churchB, adminB, true],
        [churchA, secretary, false],
        [churchA, reader, false],
        [churchB, secretaryB, false],
      ] as const) {
        const membershipId = randomUUID();
        await context.pool.query(
          `INSERT INTO organization_memberships
           (id, organization_id, account_id, is_administrator, started_at)
           VALUES ($1, $2, $3, $4, $5)`,
          [membershipId, organizationId, actor.accountId, isAdministrator, new Date(context.clock.time)],
        );
        if (actor === reader) {
          await context.pool.query("INSERT INTO roster_permissions VALUES ($1, 'read')", [membershipId]);
        }
      }

    }

    return { ...context, churchA, churchB, adminA, adminB, secretary, secretaryB, reader };
  } catch (error) {
    await context.close();
    throw error;
  }
}
