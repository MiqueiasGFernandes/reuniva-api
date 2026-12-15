import { startOrganizationMembershipE2e } from '../../setup/organization-membership.fixture';

jest.setTimeout(15_000);

describe('organization membership fixture', () => {
  let context: Awaited<ReturnType<typeof startOrganizationMembershipE2e>>;

  beforeAll(async () => { context = await startOrganizationMembershipE2e(); });
  afterAll(async () => { await context?.close(); });

  it('provides two isolated organizations, active sessions, and the real membership schema', async () => {
    const { rows } = await context.pool.query<{ organization_count: string; active_membership_count: string; session_count: string }>(
      `SELECT
         (SELECT count(*) FROM organization_registrations WHERE organization_id IN ($1, $2)) AS organization_count,
         (SELECT count(*) FROM organization_memberships WHERE organization_id IN ($1, $2) AND ended_at IS NULL) AS active_membership_count,
         (SELECT count(*) FROM identity_sessions WHERE account_id IN ($3, $4, $5, $6, $7) AND revoked_at IS NULL) AS session_count`,
      [context.organizationA, context.organizationB, context.administratorA.accountId, context.administratorA2.accountId, context.administratorB.accountId, context.invitee.accountId, context.accountWithoutMembership.accountId],
    );

    expect(rows[0]).toEqual({ organization_count: '2', active_membership_count: '3', session_count: '5' });
    expect(context.organizationA).not.toBe(context.organizationB);
    expect(context.messages).toEqual([]);
  });
});
