import { randomUUID } from 'node:crypto';
import { startFirstAdministratorE2e } from '../../setup/first-administrator.fixture';

describe('first administrator isolation and retries', () => {
  let context: Awaited<ReturnType<typeof startFirstAdministratorE2e>>;
  beforeEach(async () => { context = await startFirstAdministratorE2e(); });
  afterEach(async () => { await context?.close(); });

  it('conceals requests from other accounts and church administrators', async () => {
    expect((await context.confirm(context.churchB, context.adminB.authorization)).status).toBe(200);
    for (const actor of [context.adminB, context.reader, context.secretary]) {
      const denied = await context.confirm(context.churchA, actor.authorization);
      const missing = await context.confirm(randomUUID(), actor.authorization);
      expect(denied.status).toBe(404);
      const { instance: firstInstance, ...first } = await denied.json() as Record<string, unknown>;
      const { instance: secondInstance, ...second } = await missing.json() as Record<string, unknown>;
      expect(first).toEqual(second);
      expect(firstInstance).toBeDefined();
      expect(secondInstance).toBeDefined();
    }
    expect((await context.pool.query('SELECT * FROM organization_first_administrators WHERE organization_id = $1', [context.churchA])).rowCount).toBe(0);
  });
  it('retries without duplicate effects or restoring a terminated administrative membership', async () => {
    expect((await context.confirm()).status).toBe(200);
    await context.pool.query('UPDATE organization_memberships SET ended_at = now() WHERE account_id = $1', [context.adminA.accountId]);
    expect((await context.confirm()).status).toBe(200);
    expect((await context.pool.query('SELECT * FROM organization_first_administrators')).rowCount).toBe(1);
    expect((await context.pool.query('SELECT * FROM organization_memberships WHERE account_id = $1 AND ended_at IS NULL', [context.adminA.accountId])).rowCount).toBe(0);
    expect((await context.audit()).status).toBe(404);
  });
  it('refuses completed registrations without compatible historical evidence', async () => {
    await context.pool.query("UPDATE organization_registrations SET state = 'completed', completed_at = identified_at WHERE organization_id = $1", [context.churchA]);
    expect((await context.confirm()).status).toBe(409);
    expect((await context.pool.query('SELECT * FROM organization_first_administrators')).rowCount).toBe(0);
  });
  it('keeps independent registrations scoped even when their church details are identical', async () => {
    await context.pool.query(`UPDATE organization_registrations b SET
      name = a.name, municipality = a.municipality, state_code = a.state_code,
      email = a.email, phone = a.phone FROM organization_registrations a
      WHERE a.organization_id = $1 AND b.organization_id = $2`, [context.churchA, context.churchB]);
    expect((await context.confirm()).status).toBe(200);
    expect((await context.confirm(context.churchB, context.adminB.authorization)).status).toBe(200);
    const history = await context.pool.query('SELECT organization_id, target_account_id FROM organization_first_administrators');
    expect(history.rows).toEqual(expect.arrayContaining([
      { organization_id: context.churchA, target_account_id: context.adminA.accountId },
      { organization_id: context.churchB, target_account_id: context.adminB.accountId },
    ]));
    expect(history.rowCount).toBe(2);
  });

});
