import { startFirstAdministratorE2e } from '../../setup/first-administrator.fixture';

describe('first administrator confirmation', () => {
  let context: Awaited<ReturnType<typeof startFirstAdministratorE2e>>;
  beforeEach(async () => { context = await startFirstAdministratorE2e(); });
  afterEach(async () => { await context?.close(); });

  it('confirms the requester, completes registration and enables grants only in that church', async () => {
    const maintenance = () => fetch(`${context.url}/api/v1/organizations/${context.churchA}/roster-access/${context.secretary.accountId}/maintenance`, {
      method: 'PUT', headers: { Authorization: context.adminA.authorization },
    });
    expect((await maintenance()).status).toBe(404);
    const pending = await fetch(`${context.url}/api/v1/organization-registrations/${context.churchA}`, { headers: { Authorization: context.adminA.authorization } });
    expect((await pending.json() as { state: string }).state).toBe('pending');
    const response = await context.confirm();
    expect(response.status).toBe(200);
    expect(await response.json()).toEqual({ organizationId: context.churchA, status: 'completed' });
    const registration = await context.pool.query('SELECT state FROM organization_registrations WHERE organization_id = $1', [context.churchA]);
    expect(registration.rows[0].state).toBe('completed');
    const membership = await context.pool.query('SELECT id, is_administrator FROM organization_memberships WHERE account_id = $1', [context.adminA.accountId]);
    expect(membership.rows).toHaveLength(1);
    expect(membership.rows[0].is_administrator).toBe(true);
    expect((await context.pool.query('SELECT * FROM roster_permissions WHERE membership_id = $1', [membership.rows[0].id])).rowCount).toBe(0);
    expect((await context.pool.query('SELECT * FROM organization_first_administrators')).rowCount).toBe(1);
    expect((await maintenance()).status).toBe(204);
    const grantAudit = await fetch(`${context.url}/api/v1/organizations/${context.churchA}/roster-access/audit`, {
      headers: { Authorization: context.adminA.authorization },
    });
    expect(grantAudit.status).toBe(200);
    expect((await grantAudit.json()).items).toEqual([expect.objectContaining({
      organizationId: context.churchA,
      actorAccountId: context.adminA.accountId,
      targetAccountId: context.secretary.accountId,
      action: 'grant',
      capability: 'maintenance',
      occurredAt: expect.stringMatching(/Z$/),
    })]);
    expect((await fetch(`${context.url}/api/v1/organizations/${context.churchB}/roster-access/${context.secretaryB.accountId}/maintenance`, {
      method: 'PUT', headers: { Authorization: context.adminA.authorization },
    })).status).toBe(404);
  });
  it.each([{}, { confirm: false }, { confirm: 'true' }, { confirm: true, accountId: 'other' }, null])('rejects invalid confirmation %j', async body => {
    expect((await context.confirm(context.churchA, context.adminA.authorization, body)).status).toBe(400);
    expect((await context.pool.query('SELECT * FROM organization_first_administrators')).rowCount).toBe(0);
  });
  it('rejects invalid sessions and identifiers', async () => {
    expect((await context.confirm(context.churchA, 'Bearer unknown')).status).toBe(401);
    expect((await context.confirm('invalid')).status).toBe(400);
  });
});
