import { randomUUID } from 'node:crypto';
import { startFirstAdministratorE2e } from '../../setup/first-administrator.fixture';

describe('first administrator audit access', () => {
  let context: Awaited<ReturnType<typeof startFirstAdministratorE2e>>;
  beforeEach(async () => { context = await startFirstAdministratorE2e(); });
  afterEach(async () => { await context?.close(); });

  it('returns only the designation metadata to current administration of the same church', async () => {
    expect((await context.confirm()).status).toBe(200);
    const response = await context.audit();
    expect(response.status).toBe(200);
    expect(await response.json()).toEqual({ organizationId: context.churchA,
      actorAccountId: context.adminA.accountId, targetAccountId: context.adminA.accountId,
      action: 'first-administrator-designated', occurredAt: '2026-12-04T12:00:00.000Z' });
  });
  it('refuses invalid sessions, other churches, ended memberships and roster-only permissions', async () => {
    expect((await context.confirm()).status).toBe(200);
    expect((await context.confirm(context.churchB, context.adminB.authorization)).status).toBe(200);
    expect((await context.audit(context.churchA, 'Bearer unknown')).status).toBe(401);
    expect((await context.audit('invalid')).status).toBe(400);
    await fetch(`${context.url}/api/v1/organizations/${context.churchA}/roster-access/${context.secretary.accountId}/maintenance`, {
      method: 'PUT', headers: { Authorization: context.adminA.authorization },
    });
    for (const actor of [context.adminB, context.reader, context.secretary]) {
      const denied = await context.audit(context.churchA, actor.authorization);
      const missing = await context.audit(randomUUID(), actor.authorization);
      expect(denied.status).toBe(404);
      const { instance: first, ...a } = await denied.json() as Record<string, unknown>;
      const { instance: second, ...b } = await missing.json() as Record<string, unknown>;
      expect(a).toEqual(b);
      expect(first).toBeDefined(); expect(second).toBeDefined();
    }
    await context.pool.query('UPDATE organization_memberships SET ended_at = now() WHERE account_id = $1', [context.adminA.accountId]);
    expect((await context.audit()).status).toBe(404);
  });
  it('uses the current administrator rather than the historical recipient to authorize reading', async () => {
    expect((await context.confirm()).status).toBe(200);
    await context.pool.query('UPDATE organization_memberships SET is_administrator = true WHERE account_id = $1', [context.secretary.accountId]);
    await context.pool.query('UPDATE organization_memberships SET ended_at = now() WHERE account_id = $1', [context.adminA.accountId]);
    const response = await context.audit(context.churchA, context.secretary.authorization);
    expect(response.status).toBe(200);
    expect(await response.json()).toMatchObject({ actorAccountId: context.adminA.accountId });
    await context.pool.query('DELETE FROM organization_first_administrators WHERE organization_id = $1', [context.churchA]);
    const missing = await context.audit(context.churchA, context.secretary.authorization);
    expect(missing.status).toBe(404);
    expect(await missing.json()).toMatchObject({ type: 'about:blank', title: 'Not Found', status: 404, detail: 'Resource not found.' });
  });
  it('refuses a revoked session even while the administrative membership remains active', async () => {
    expect((await context.confirm()).status).toBe(200);
    await context.pool.query('UPDATE identity_sessions SET revoked_at = now() WHERE account_id = $1', [context.adminA.accountId]);
    expect((await context.audit()).status).toBe(401);
    expect((await context.confirm()).status).toBe(401);
  });

});
