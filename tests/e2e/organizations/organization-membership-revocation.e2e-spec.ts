import { APPLICATION_LOGGER, type IApplicationLoggerPort } from '../../../src/application/ports/logger.port';
import { AuthorizeRosterAccessUseCase } from '../../../src/module/organizations/application/use-cases/authorize-roster-access.use-case';
import { RosterOperation } from '../../../src/module/organizations/domain/use-cases/roster-access.commands';
import { startRosterAccessE2e } from '../../setup/roster-access.fixture';

describe('organization membership revocation', () => {
  let context: Awaited<ReturnType<typeof startRosterAccessE2e>>;
  beforeEach(async () => { context = await startRosterAccessE2e(); });
  afterEach(async () => { await context.close(); });

  function revoke(authorization: string, accountId: string) {
    return fetch(`${context.url}/api/v1/organizations/${context.churchA}/memberships/${accountId}`, {
      method: 'DELETE', headers: { Authorization: authorization },
    });
  }

  it('ends the membership, removes its permissions and records the administrative action', async () => {
    const { adminA, adminB, reader, churchA, churchB, pool, app } = context;
    await pool.query(
      'INSERT INTO organization_memberships (id, organization_id, account_id, started_at) VALUES (gen_random_uuid(), $1, $2, now())',
      [churchB, reader.accountId],
    );
    await pool.query("INSERT INTO roster_permissions SELECT id, 'read' FROM organization_memberships WHERE organization_id = $1 AND account_id = $2",
      [churchB, reader.accountId]);
    const work = jest.fn(async () => 'allowed');
    const read = (organizationId: string) => app.get(AuthorizeRosterAccessUseCase).execute(
      { organizationId, authorization: reader.authorization, operation: RosterOperation.Read }, work,
    );
    await expect(read(churchA)).resolves.toBe('allowed');
    expect((await revoke('Bearer invalid', reader.accountId)).status).toBe(401);
    await pool.query("INSERT INTO roster_permissions SELECT id, 'maintenance' FROM organization_memberships WHERE organization_id = $1 AND account_id = $2",
      [churchA, context.secretary.accountId]);
    expect((await revoke(context.secretary.authorization, reader.accountId)).status).toBe(404);
    expect((await revoke(adminA.authorization, adminB.accountId)).status).toBe(404);
    expect((await revoke(adminB.authorization, reader.accountId)).status).toBe(404);
    expect((await revoke(reader.authorization, adminA.accountId)).status).toBe(404);
    expect((await revoke(adminA.authorization, adminA.accountId)).status).toBe(404);
    expect((await revoke(adminA.authorization, reader.accountId)).status).toBe(204);
    expect((await revoke(adminA.authorization, reader.accountId)).status).toBe(404);
    work.mockClear();
    await expect(read(churchA)).rejects.toMatchObject({ status: 404 });
    expect(work).not.toHaveBeenCalled();
    await expect(read(churchB)).resolves.toBe('allowed');
    const membership = await pool.query(
      'SELECT id, ended_at FROM organization_memberships WHERE organization_id = $1 AND account_id = $2',
      [churchA, reader.accountId],
    );
    expect(membership.rows[0].ended_at).toBeInstanceOf(Date);
    expect((await pool.query('SELECT capability FROM roster_permissions WHERE membership_id = $1',
      [membership.rows[0].id])).rows).toEqual([]);
    await pool.query(
      'INSERT INTO organization_memberships (id, organization_id, account_id, started_at) VALUES (gen_random_uuid(), $1, $2, now())',
      [churchA, reader.accountId],
    );
    await expect(read(churchA)).rejects.toMatchObject({ status: 404 });
    const audit = await pool.query('SELECT action, actor_account_id, capability FROM roster_access_audit ORDER BY action');
    expect(audit.rows).toEqual([
      { action: 'membership_end', actor_account_id: null, capability: 'read' },
      { action: 'membership_revoked', actor_account_id: adminA.accountId, capability: null },
    ]);
  });

  it('preserves one administrator under reciprocal revocations', async () => {
    const { adminA, secretary, churchA, pool } = context;
    await pool.query('UPDATE organization_memberships SET is_administrator = true WHERE account_id = $1', [secretary.accountId]);
    const responses = await Promise.all([
      revoke(adminA.authorization, secretary.accountId),
      revoke(secretary.authorization, adminA.accountId),
    ]);
    expect(responses.map(response => response.status).sort()).toEqual([204, 404]);
    const active = await pool.query(
      'SELECT id FROM organization_memberships WHERE organization_id = $1 AND is_administrator AND ended_at IS NULL',
      [churchA],
    );
    expect(active.rows).toHaveLength(1);
  });

  it('commits access removal when one audit event fails', async () => {
    const { adminA, reader, pool } = context;
    const warn = jest.spyOn(context.app.get<IApplicationLoggerPort>(APPLICATION_LOGGER), 'warn');
    await pool.query("ALTER TABLE roster_access_audit ADD CONSTRAINT fail_one CHECK (action <> 'membership_revoked')");
    expect((await revoke(adminA.authorization, reader.accountId)).status).toBe(204);
    expect((await pool.query('SELECT action FROM roster_access_audit')).rows).toEqual([{ action: 'membership_end' }]);
    expect(warn).toHaveBeenCalledWith(expect.objectContaining({ event: 'roster_access_audit_failed' }));
    warn.mockRestore();
    expect((await revoke(adminA.authorization, reader.accountId)).status).toBe(404);
  });

  it('rolls back the revocation when removal of permissions fails', async () => {
    const { adminA, reader, pool } = context;
    await pool.query(`
      CREATE FUNCTION reject_permission_removal() RETURNS trigger LANGUAGE plpgsql AS $$
      BEGIN RAISE EXCEPTION 'synthetic removal failure'; END $$;
      CREATE TRIGGER reject_removal BEFORE DELETE ON roster_permissions
      FOR EACH ROW EXECUTE FUNCTION reject_permission_removal();
    `);
    expect((await revoke(adminA.authorization, reader.accountId)).status).toBe(500);
    const membership = await pool.query('SELECT ended_at FROM organization_memberships WHERE account_id = $1', [reader.accountId]);
    expect(membership.rows).toEqual([{ ended_at: null }]);
    expect((await pool.query('SELECT action FROM roster_access_audit')).rows).toEqual([]);
  });
});
