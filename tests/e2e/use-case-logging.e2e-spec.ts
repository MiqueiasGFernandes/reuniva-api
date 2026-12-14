import { Logger } from '@nestjs/common';
import { CreateAccountUseCase } from '../../src/module/identity/application/use-cases/create-account.use-case';
import { ExpireOverdueRegistrationRequestsUseCase } from '../../src/module/organizations/application/use-cases/expire-overdue-registration-requests.use-case';
import { CloseRequestingAccountUseCase } from '../../src/module/organizations/application/use-cases/close-requesting-account.use-case';
import { PgTransaction } from '../../src/module/organizations/infrastructure/pg-transaction';
import { AuthorizeRosterAccessUseCase } from '../../src/module/organizations/application/use-cases/authorize-roster-access.use-case';
import { RosterOperation } from '../../src/module/organizations/domain/use-cases/roster-access.commands';
import { startFirstAdministratorE2e } from '../setup/first-administrator.fixture';

interface RecordedEvent { event?: string; context?: string; requestId?: string | null }

describe('use case observability', () => {
  let context: Awaited<ReturnType<typeof startFirstAdministratorE2e>>;
  let log: jest.SpyInstance;
  let debug: jest.SpyInstance;
  let verbose: jest.SpyInstance;
  beforeEach(async () => {
    context = await startFirstAdministratorE2e();
    log = jest.spyOn(Logger.prototype, 'log').mockImplementation(() => {});
    debug = jest.spyOn(Logger.prototype, 'debug').mockImplementation(() => {});
    verbose = jest.spyOn(Logger.prototype, 'verbose').mockImplementation(() => {});
  });
  afterEach(async () => {
    log?.mockRestore(); debug?.mockRestore(); verbose?.mockRestore();
    await context?.close();
  });

  it('logs account and session changes without credentials or personal data', async () => {
    const email = 'synthetic-logging@example.test';
    const password = 'synthetic-password-for-logging';
    context.clock.time = Date.now();
    const account = await context.app.get(CreateAccountUseCase).execute(email, password);
    expect((await context.pool.query('SELECT id FROM identity_accounts WHERE id = $1', [account.id])).rowCount).toBe(1);
    const login = await fetch(`${context.url}/api/v1/identity/sessions`, {
      method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ email, password }),
    });
    expect(login.status).toBe(200);
    const { accessToken } = await login.json() as { accessToken: string };
    const logout = await fetch(`${context.url}/api/v1/identity/sessions/current`, {
      method: 'DELETE', headers: { Authorization: `Bearer ${accessToken}` },
    });
    expect(logout.status).toBe(204);
    const entries = log.mock.calls.map(call => call[0] as RecordedEvent);
    expect(entries).toEqual(expect.arrayContaining([
      expect.objectContaining({ event: 'account_created', context: 'CreateAccountUseCase', requestId: null }),
      expect.objectContaining({ event: 'session_created', context: 'CreateSessionUseCase', requestId: login.headers.get('x-request-id') }),
      expect.objectContaining({ event: 'session_closure_applied', context: 'CloseSessionUseCase', requestId: logout.headers.get('x-request-id') }),
    ]));
    const serialized = JSON.stringify([...log.mock.calls, ...debug.mock.calls, ...verbose.mock.calls]);
    for (const secret of [email, password, accessToken, account.id, account.passwordHash]) expect(serialized).not.toContain(secret);
  });

  it('logs audit reads and authorization after the protected transaction succeeds', async () => {
    expect((await context.confirm()).status).toBe(200);
    const audit = await context.audit();
    expect(audit.status).toBe(200);
    expect(debug).toHaveBeenCalledWith(expect.objectContaining({
      event: 'first_administrator_audit_viewed', context: 'ViewFirstAdministratorAuditUseCase', requestId: audit.headers.get('x-request-id'),
    }), 'ViewFirstAdministratorAuditUseCase');
    const result = await context.app.get(AuthorizeRosterAccessUseCase).execute({
      organizationId: context.churchA, authorization: context.reader.authorization, operation: RosterOperation.Read,
    }, async () => 'protected-result');
    expect(result).toBe('protected-result');
    expect(verbose).toHaveBeenCalledWith(expect.objectContaining({
      event: 'roster_operation_authorized', context: 'AuthorizeRosterAccessUseCase',
    }), 'AuthorizeRosterAccessUseCase');
  });

  it('does not log a successful authorization if the protected operation rolls back', async () => {
    await expect(context.app.get(AuthorizeRosterAccessUseCase).execute({
      organizationId: context.churchA, authorization: context.reader.authorization, operation: RosterOperation.Read,
    }, async () => { throw new Error('synthetic rollback'); })).rejects.toThrow('synthetic rollback');
    expect(verbose.mock.calls.map(call => (call[0] as RecordedEvent)?.event)).not.toContain('roster_operation_authorized');
  });

  it('does not log account creation when persistence fails', async () => {
    await context.pool.query(`CREATE FUNCTION reject_account_log_test() RETURNS trigger LANGUAGE plpgsql AS $$
      BEGIN RAISE EXCEPTION 'Synthetic account failure'; END; $$;
      CREATE TRIGGER reject_account_log_test BEFORE INSERT ON identity_accounts
      FOR EACH ROW EXECUTE FUNCTION reject_account_log_test()`);
    await expect(context.app.get(CreateAccountUseCase).execute('rejected@example.test', 'synthetic-password')).rejects.toThrow();
    expect(log.mock.calls.map(call => (call[0] as RecordedEvent)?.event)).not.toContain('account_created');
  });
  it('logs expiration after commits and does not emit another success summary on repetition', async () => {
    await context.pool.query('DELETE FROM roster_permissions');
    await context.pool.query('DELETE FROM organization_memberships');
    const deadline = (await context.pool.query('SELECT max(expires_at) AS deadline FROM organization_registrations')).rows[0].deadline;
    context.clock.time = deadline.getTime();
    const expire = context.app.get(ExpireOverdueRegistrationRequestsUseCase);
    expect(await expire.execute()).toMatchObject({ count: 2, failed: 0 });
    expect(await expire.execute()).toMatchObject({ count: 0, failed: 0 });
    const summaries = log.mock.calls.filter(call => (call[0] as RecordedEvent)?.event === 'registration_expiration');
    expect(summaries).toHaveLength(1);
    expect(summaries[0][0]).toMatchObject({ context: 'ExpireOverdueRegistrationRequestsUseCase', count: 2, maxDelayMs: 0 });
  });

  it('logs account closure only when its transaction commits a change', async () => {
    await context.pool.query('DELETE FROM roster_permissions');
    await context.pool.query('DELETE FROM organization_memberships');
    const close = context.app.get(CloseRequestingAccountUseCase);
    const deactivate = async (transaction: Parameters<Parameters<typeof close.execute>[1]>[0]) => {
      await PgTransaction.clientFor(transaction).query("UPDATE identity_accounts SET state = 'closed' WHERE id = $1", [context.adminA.accountId]);
    };
    await expect(close.execute(context.adminA.accountId, async transaction => {
      await deactivate(transaction);
      throw new Error('synthetic rollback');
    })).rejects.toThrow('synthetic rollback');
    expect(log.mock.calls.map(call => (call[0] as RecordedEvent)?.event)).not.toContain('requesting_account_closed');
    await close.execute(context.adminA.accountId, deactivate);
    await close.execute(context.adminA.accountId, deactivate);
    const closures = log.mock.calls.filter(call => (call[0] as RecordedEvent)?.event === 'requesting_account_closed');
    expect(closures).toHaveLength(1);
    expect(closures[0][0]).toMatchObject({ context: 'CloseRequestingAccountUseCase' });
  });

});
