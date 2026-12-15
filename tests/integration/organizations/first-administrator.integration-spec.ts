import { PgTransaction } from '../../../src/module/organizations/infrastructure/pg-transaction';
import { CloseRequestingAccountUseCase } from '../../../src/module/organizations/application/use-cases/close-requesting-account.use-case';
import { CompleteOrganizationRegistrationUseCase } from '../../../src/module/organizations/application/use-cases/complete-organization-registration.use-case';
import { startFirstAdministratorE2e } from '../../setup/first-administrator.fixture';

describe('first administrator atomic transactions', () => {
  let context: Awaited<ReturnType<typeof startFirstAdministratorE2e>>;
  beforeEach(async () => { context = await startFirstAdministratorE2e(); }, 15_000);
  afterEach(async () => { await context?.close(); });

  async function expectPendingWithoutAuthority() {
    expect((await context.pool.query('SELECT * FROM organization_first_administrators')).rowCount).toBe(0);
    expect((await context.pool.query('SELECT * FROM organization_memberships WHERE account_id = $1', [context.adminA.accountId])).rowCount).toBe(0);
    expect((await context.pool.query('SELECT state FROM organization_registrations WHERE organization_id = $1', [context.churchA])).rows[0].state).toBe('pending');
  }
  it('persists real authority through the shared completion transaction', async () => {
    await expect(context.app.get(CompleteOrganizationRegistrationUseCase).execute(context.adminA.accountId, context.churchA)).resolves.toBe(true);
    expect((await context.pool.query('SELECT * FROM organization_first_administrators')).rowCount).toBe(1);
  });
  it('serializes retries and refuses a simultaneous confirmation by another account', async () => {
    const responses = await Promise.all([context.confirm(), context.confirm(), context.confirm(context.churchA, context.adminB.authorization)]);
    expect(responses.map(response => response.status)).toEqual([200, 200, 404]);
    expect((await context.pool.query('SELECT * FROM organization_first_administrators')).rowCount).toBe(1);
    expect((await context.pool.query('SELECT * FROM organization_memberships WHERE account_id = $1', [context.adminA.accountId])).rowCount).toBe(1);
  });
  it('rolls back the membership and completion when durable audit fails', async () => {
    await context.pool.query(`CREATE FUNCTION fail_first_audit() RETURNS trigger LANGUAGE plpgsql AS $$
      BEGIN RAISE EXCEPTION 'Synthetic audit failure'; END; $$;
      CREATE TRIGGER fail_first_audit BEFORE INSERT ON organization_first_administrators
      FOR EACH ROW EXECUTE FUNCTION fail_first_audit()`);
    expect((await context.confirm()).status).toBe(500);
    await expectPendingWithoutAuthority();
  });
  it('rolls back historical evidence and membership when completion persistence fails', async () => {
    await context.pool.query(`CREATE FUNCTION fail_completion() RETURNS trigger LANGUAGE plpgsql AS $$
      BEGIN IF NEW.state = 'completed' THEN RAISE EXCEPTION 'Synthetic completion failure'; END IF; RETURN NEW; END; $$;
      CREATE TRIGGER fail_completion BEFORE UPDATE ON organization_registrations
      FOR EACH ROW EXECUTE FUNCTION fail_completion()`);
    expect((await context.confirm()).status).toBe(500);
    await expectPendingWithoutAuthority();
  });
  async function removeSyntheticRosterMemberships() {
    await context.pool.query('DELETE FROM roster_permissions WHERE membership_id IN (SELECT id FROM organization_memberships WHERE organization_id = $1)', [context.churchA]);
    await context.pool.query('DELETE FROM organization_memberships WHERE organization_id = $1', [context.churchA]);
  }
  it('refuses the deadline boundary without granting authority', async () => {
    await removeSyntheticRosterMemberships();
    const row = (await context.pool.query('SELECT expires_at FROM organization_registrations WHERE organization_id = $1', [context.churchA])).rows[0];
    context.clock.time = row.expires_at.getTime();
    expect((await context.confirm()).status).toBe(409);
    expect((await context.pool.query('SELECT * FROM organization_first_administrators')).rowCount).toBe(0);
    expect((await context.pool.query('SELECT * FROM organization_memberships WHERE account_id = $1', [context.adminA.accountId])).rowCount).toBe(0);
  });
  it('reverts designation if the clock reaches the deadline during its transaction', async () => {
    await removeSyntheticRosterMemberships();
    const deadline = (await context.pool.query('SELECT expires_at FROM organization_registrations WHERE organization_id = $1', [context.churchA])).rows[0].expires_at.getTime();
    let calls = 0;
    context.clock.now = () => ++calls >= 3 ? deadline : context.clock.time;
    expect((await context.confirm()).status).toBe(409);
    expect((await context.pool.query('SELECT * FROM organization_first_administrators')).rowCount).toBe(0);
    expect((await context.pool.query('SELECT * FROM organization_memberships WHERE account_id = $1', [context.adminA.accountId])).rowCount).toBe(0);
  });
  it('refuses an inactive requesting account and does not promote an existing membership', async () => {
    await context.pool.query("UPDATE identity_accounts SET state = 'closed' WHERE id = $1", [context.adminA.accountId]);
    expect((await context.confirm()).status).toBe(401);
    await context.pool.query("UPDATE identity_accounts SET state = 'active' WHERE id = $1", [context.adminA.accountId]);
    await context.pool.query(`INSERT INTO organization_memberships (id, organization_id, account_id, started_at)
      VALUES (gen_random_uuid(), $1, $2, now())`, [context.churchA, context.adminA.accountId]);
    expect((await context.confirm()).status).toBe(403);
    expect((await context.pool.query('SELECT is_administrator FROM organization_memberships WHERE account_id = $1', [context.adminA.accountId])).rows[0].is_administrator).toBe(false);
    expect((await context.pool.query('SELECT * FROM organization_first_administrators')).rowCount).toBe(0);
  });
  it('refuses completion when account closure holds the account lock first', async () => {
    await removeSyntheticRosterMemberships();
    const reached = Promise.withResolvers<void>();
    const release = Promise.withResolvers<void>();
    const closing = context.app.get(CloseRequestingAccountUseCase).execute(context.adminA.accountId, async transaction => {
      await PgTransaction.clientFor(transaction).query("UPDATE identity_accounts SET state = 'closed' WHERE id = $1", [context.adminA.accountId]);
      reached.resolve();
      await release.promise;
    });
    await reached.promise;
    const completing = context.app.get(CompleteOrganizationRegistrationUseCase).execute(context.adminA.accountId, context.churchA);
    const refusal = expect(completing).rejects.toMatchObject({ code: 'UNAUTHORIZED' });
    release.resolve();
    await Promise.all([closing, refusal]);
    expect((await context.pool.query('SELECT * FROM organization_first_administrators')).rowCount).toBe(0);
    expect((await context.pool.query('SELECT * FROM organization_registrations WHERE organization_id = $1', [context.churchA])).rowCount).toBe(0);
  });

});
