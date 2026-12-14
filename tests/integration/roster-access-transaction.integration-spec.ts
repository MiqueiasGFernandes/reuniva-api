import { randomUUID } from 'node:crypto';
import { APPLICATION_LOGGER, type IApplicationLoggerPort } from '../../src/application/ports/logger.port';
import { startRosterAccessE2e } from '../setup/roster-access.fixture';

describe('roster permission persistence', () => {
  let context: Awaited<ReturnType<typeof startRosterAccessE2e>>;
  let membershipId: string;

  beforeAll(async () => {
    context = await startRosterAccessE2e();
    membershipId = (await context.pool.query<{ id: string }>(
      'SELECT id FROM organization_memberships WHERE organization_id = $1 AND account_id = $2',
      [context.churchA, context.secretary.accountId],
    )).rows[0].id;
  });
  afterAll(async () => { await context?.close(); });
  beforeEach(async () => {
    await context.pool.query('DELETE FROM roster_access_audit');
    await context.pool.query('DELETE FROM roster_permissions');
  });

  it('keeps read and maintenance independent and prevents duplicate capabilities', async () => {
    await context.pool.query("INSERT INTO roster_permissions VALUES ($1, 'read'), ($1, 'maintenance')", [membershipId]);
    await expect(context.pool.query("INSERT INTO roster_permissions VALUES ($1, 'read')", [membershipId]))
      .rejects.toMatchObject({ code: '23505' });
    await context.pool.query("DELETE FROM roster_permissions WHERE membership_id = $1 AND capability = 'maintenance'", [membershipId]);
    const result = await context.pool.query('SELECT capability FROM roster_permissions WHERE membership_id = $1', [membershipId]);
    expect(result.rows).toEqual([{ capability: 'read' }]);
  });

  it('requires a real membership and a supported capability', async () => {
    await expect(context.pool.query("INSERT INTO roster_permissions VALUES ($1, 'read')", [randomUUID()]))
      .rejects.toMatchObject({ code: '23503' });
    await expect(context.pool.query("INSERT INTO roster_permissions VALUES ($1, 'admin')", [membershipId]))
      .rejects.toMatchObject({ code: '23514' });
  });

  it('stores automatic membership endings and rejects inconsistent authors', async () => {
    const insert = (actor: string | null, action: string, capability: string | null = 'read') => context.pool.query(
      `INSERT INTO roster_access_audit
       (organization_id, actor_account_id, target_account_id, action, capability, occurred_at)
       VALUES ($1, $2, $3, $4, $5, now())`,
      [context.churchA, actor, context.secretary.accountId, action, capability],
    );
    await insert(null, 'membership_end');
    await insert(context.adminA.accountId, 'membership_revoked', null);
    await expect(insert(null, 'membership_revoked', null)).rejects.toMatchObject({ code: '23514' });
    await expect(insert(context.adminA.accountId, 'membership_revoked')).rejects.toMatchObject({ code: '23514' });
    await insert(context.adminA.accountId, 'grant');
    await expect(insert(null, 'grant')).rejects.toMatchObject({ code: '23514' });
    await expect(insert(context.adminA.accountId, 'membership_end')).rejects.toMatchObject({ code: '23514' });
    expect((await context.pool.query('SELECT action FROM roster_access_audit ORDER BY id')).rows)
      .toEqual([{ action: 'membership_end' }, { action: 'membership_revoked' }, { action: 'grant' }]);
  });

  it('records durable audit metadata and rolls back a permission if audit fails', async () => {
    const client = await context.pool.connect();
    try {
      await client.query('BEGIN');
      await client.query("INSERT INTO roster_permissions VALUES ($1, 'maintenance')", [membershipId]);
      await expect(client.query(
        `INSERT INTO roster_access_audit
         (organization_id, actor_account_id, target_account_id, action, capability, occurred_at)
         VALUES ($1, $2, $3, 'invalid', 'maintenance', now())`,
        [context.churchA, context.adminA.accountId, context.secretary.accountId],
      )).rejects.toMatchObject({ code: '23514' });
      await client.query('ROLLBACK');
    } finally { client.release(); }
    expect((await context.pool.query('SELECT * FROM roster_permissions')).rowCount).toBe(0);
    await context.pool.query(
      `INSERT INTO roster_access_audit
       (organization_id, actor_account_id, target_account_id, action, capability, occurred_at)
       VALUES ($1, $2, $3, 'grant', 'maintenance', $4)`,
      [context.churchA, context.adminA.accountId, context.secretary.accountId, '2026-12-11T12:00:00Z'],
    );
    const event = (await context.pool.query('SELECT * FROM roster_access_audit')).rows[0];
    expect(event).toMatchObject({ organization_id: context.churchA, actor_account_id: context.adminA.accountId,
      target_account_id: context.secretary.accountId, action: 'grant', capability: 'maintenance' });
    expect(event.occurred_at.toISOString()).toBe('2026-12-11T12:00:00.000Z');
  });
});

describe('roster maintenance transactions through HTTP', () => {
  let context: Awaited<ReturnType<typeof startRosterAccessE2e>>;
  beforeEach(async () => { context = await startRosterAccessE2e(); });
  afterEach(async () => { await context?.close(); });

  function change(method: string) {
    return fetch(`${context.url}/api/v1/organizations/${context.churchA}/roster-access/${context.secretary.accountId}/maintenance`, {
      method, headers: { Authorization: context.adminA.authorization },
    });
  }

  it.each(['PUT', 'DELETE'])('keeps %s when audit persistence fails and logs a warning', async method => {
    if (method === 'DELETE') expect((await change('PUT')).status).toBe(204);
    await context.pool.query('DELETE FROM roster_access_audit');
    await context.pool.query(`CREATE SEQUENCE audit_attempts;
      CREATE FUNCTION reject_roster_audit() RETURNS trigger LANGUAGE plpgsql AS $$
      BEGIN PERFORM nextval('audit_attempts'); RAISE EXCEPTION 'Synthetic audit failure'; END; $$;
      CREATE TRIGGER reject_roster_audit BEFORE INSERT ON roster_access_audit
      FOR EACH ROW EXECUTE FUNCTION reject_roster_audit()`);
    const order: string[] = [];
    const logger = context.app.get<IApplicationLoggerPort>(APPLICATION_LOGGER);
    const warning = jest.spyOn(logger, 'warn').mockImplementation(() => {
      order.push('warning');
    });
    const response = await change(method);
    order.push('response');
    expect(response.status).toBe(204);
    const permissions = await context.pool.query("SELECT * FROM roster_permissions WHERE capability = 'maintenance'");
    expect(permissions.rowCount).toBe(method === 'PUT' ? 1 : 0);
    expect(order).toEqual(['warning', 'response']);
    expect(warning.mock.invocationCallOrder[0]).toBeLessThan(warning.mock.invocationCallOrder[1] ?? Number.MAX_SAFE_INTEGER);
    expect((await context.pool.query('SELECT * FROM roster_access_audit')).rowCount).toBe(0);
    expect(warning).toHaveBeenCalledTimes(1);
    expect((await context.pool.query('SELECT last_value FROM audit_attempts')).rows[0].last_value).toBe('1');
    expect(JSON.stringify(warning.mock.calls)).not.toContain(context.secretary.accountId);
    warning.mockRestore();
  });

  it('does not report success when the main transaction fails at commit', async () => {
    await context.pool.query(`CREATE FUNCTION reject_permission_commit() RETURNS trigger LANGUAGE plpgsql AS $$
      BEGIN RAISE EXCEPTION 'Synthetic commit failure'; END; $$;
      CREATE CONSTRAINT TRIGGER reject_permission_commit AFTER INSERT ON roster_permissions
      DEFERRABLE INITIALLY DEFERRED FOR EACH ROW EXECUTE FUNCTION reject_permission_commit()`);
    expect((await change('PUT')).status).toBe(500);
    expect((await context.pool.query("SELECT * FROM roster_permissions WHERE capability = 'maintenance'")).rowCount).toBe(0);
    expect((await context.pool.query('SELECT * FROM roster_access_audit')).rowCount).toBe(0);
  });

  it('serializes repeated grants and withdrawals without duplicate events', async () => {
    const grants = await Promise.all([change('PUT'), change('PUT')]);
    expect(grants.map(response => response.status)).toEqual([204, 204]);
    const withdrawals = await Promise.all([change('DELETE'), change('DELETE')]);
    expect(withdrawals.map(response => response.status)).toEqual([204, 204]);
    expect((await context.pool.query('SELECT action FROM roster_access_audit ORDER BY id')).rows)
      .toEqual([{ action: 'grant' }, { action: 'revoke' }]);
  });

  it('refuses grants after the target membership ends and requires a new grant after return', async () => {
    expect((await change('PUT')).status).toBe(204);
    await context.pool.query('UPDATE organization_memberships SET ended_at = now() WHERE account_id = $1', [context.secretary.accountId]);
    expect((await change('PUT')).status).toBe(404);
    const id = randomUUID();
    await context.pool.query(
      'INSERT INTO organization_memberships (id, organization_id, account_id, started_at) VALUES ($1, $2, $3, now())',
      [id, context.churchA, context.secretary.accountId],
    );
    expect((await context.pool.query('SELECT * FROM roster_permissions WHERE membership_id = $1', [id])).rowCount).toBe(0);
    expect((await change('PUT')).status).toBe(204);
    expect((await context.pool.query('SELECT * FROM roster_permissions WHERE membership_id = $1', [id])).rowCount).toBe(1);
  });
});
