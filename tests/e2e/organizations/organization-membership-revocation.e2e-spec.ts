import { randomUUID } from 'node:crypto';
import { CryptoAccessTokenAdapter } from '../../../src/module/identity/infrastructure/providers/crypto-access-token.adapter';
import { PgIdentityAccountRepository } from '../../../src/module/identity/infrastructure/pg-identity-account.repository';
import { AuthorizeRosterAccessUseCase } from '../../../src/module/organizations/application/use-cases/authorize-roster-access.use-case';
import { RosterOperation } from '../../../src/module/organizations/domain/use-cases/roster-access.commands';
import { startOrganizationMembershipE2e } from '../../setup/organization-membership.fixture';

jest.setTimeout(15_000);

describe('organization membership exit and revocation', () => {
  let context: Awaited<ReturnType<typeof startOrganizationMembershipE2e>>;

  beforeAll(async () => { context = await startOrganizationMembershipE2e(); });
  afterAll(async () => { await context?.close(); });

  async function addMember(accountId: string) {
    const membershipId = randomUUID();
    await context.pool.query(
      `INSERT INTO organization_memberships (id, organization_id, account_id, is_administrator, started_at)
       VALUES ($1, $2, $3, false, $4)`, [membershipId, context.organizationA, accountId, new Date(context.clock.time)],
    );
    await context.pool.query('INSERT INTO roster_permissions (membership_id, capability) VALUES ($1, $2)', [membershipId, 'maintenance']);
    return membershipId;
  }

  it('ends only the caller membership and removes its permissions while preserving the session', async () => {
    const membershipId = await addMember(context.invitee.accountId);
    const authorization = context.app.get(AuthorizeRosterAccessUseCase);
    await expect(authorization.execute(
      { organizationId: context.organizationA, authorization: context.invitee.authorization, operation: RosterOperation.Write },
      async () => true,
    )).resolves.toBe(true);
    const response = await fetch(
      `${context.url}/api/v1/organizations/${context.organizationA}/memberships/current`,
      { method: 'DELETE', headers: { Authorization: context.invitee.authorization } },
    );
    const membership = await context.pool.query<{ ended_at: Date }>('SELECT ended_at FROM organization_memberships WHERE id = $1', [membershipId]);
    const permissions = await context.pool.query('SELECT 1 FROM roster_permissions WHERE membership_id = $1', [membershipId]);
    const sessions = await context.pool.query('SELECT 1 FROM identity_sessions WHERE account_id = $1 AND revoked_at IS NULL', [context.invitee.accountId]);

    expect(response.status).toBe(204);
    expect(membership.rows[0].ended_at).toBeInstanceOf(Date);
    expect(permissions.rows).toHaveLength(0);
    expect(sessions.rows).toHaveLength(1);
    await expect(authorization.execute(
      { organizationId: context.organizationA, authorization: context.invitee.authorization, operation: RosterOperation.Write },
      async () => true,
    )).rejects.toThrow();
  });

  it('does not allow the only administrator to leave', async () => {
    const response = await fetch(
      `${context.url}/api/v1/organizations/${context.organizationB}/memberships/current`,
      { method: 'DELETE', headers: { Authorization: context.administratorB.authorization } },
    );
    const membership = await context.pool.query(
      'SELECT 1 FROM organization_memberships WHERE organization_id = $1 AND account_id = $2 AND ended_at IS NULL',
      [context.organizationB, context.administratorB.accountId],
    );

    expect(response.status).toBe(409);
    expect(membership.rows).toHaveLength(1);
  });

  it('serializes voluntary exit against an authorized revocation', async () => {
    const membershipId = await addMember(context.invitee.accountId);
    const token = new CryptoAccessTokenAdapter().generate();
    const passwordHash = 'fixture-account-without-password-login';
    const actorId = randomUUID();
    await context.pool.query(
      `INSERT INTO identity_accounts (id, email, password_hash, state, created_at, updated_at)
       VALUES ($1, $2, $3, 'active', now(), now())`, [actorId, `${actorId}@example.test`, passwordHash],
    );
    const identities = new PgIdentityAccountRepository(context.pool);
    await identities.createSession(actorId, passwordHash, token, context.clock.time);
    const secondAdministratorMembershipId = randomUUID();
    await context.pool.query(
      `INSERT INTO organization_memberships (id, organization_id, account_id, is_administrator, started_at)
       VALUES ($1, $2, $3, true, now())`, [secondAdministratorMembershipId, context.organizationA, actorId],
    );

    const [left, revoked] = await Promise.all([
      fetch(`${context.url}/api/v1/organizations/${context.organizationA}/memberships/current`, {
        method: 'DELETE', headers: { Authorization: context.invitee.authorization },
      }),
      fetch(`${context.url}/api/v1/organizations/${context.organizationA}/memberships/${context.invitee.accountId}`, {
        method: 'DELETE', headers: { Authorization: `Bearer ${token}` },
      }),
    ]);
    const ended = await context.pool.query<{ ended_at: Date | null }>('SELECT ended_at FROM organization_memberships WHERE id = $1', [membershipId]);
    const audit = await context.pool.query(
      `SELECT id FROM roster_access_audit WHERE organization_id = $1 AND target_account_id = $2 AND action IN ('membership_end', 'membership_revoked')`,
      [context.organizationA, context.invitee.accountId],
    );

    expect([left.status, revoked.status].filter((status) => status === 204)).toHaveLength(1);
    expect(ended.rows[0].ended_at).toBeInstanceOf(Date);
    expect(audit.rows.length).toBeGreaterThan(0);
  });
});
