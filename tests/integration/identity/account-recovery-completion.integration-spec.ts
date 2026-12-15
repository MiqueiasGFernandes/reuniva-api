import { createHash, randomBytes, randomUUID } from 'node:crypto';
import { PgAccountRecoveryRepository } from '../../../src/module/identity/infrastructure/pg-account-recovery.repository';
import { startAccountRecoveryE2e } from '../../setup/account-recovery.fixture';

describe('account recovery completion persistence', () => {
  let context: Awaited<ReturnType<typeof startAccountRecoveryE2e>>;
  let recovery: PgAccountRecoveryRepository;

  beforeAll(async () => {
    context = await startAccountRecoveryE2e();
    recovery = context.app.get(PgAccountRecoveryRepository);
  }, 120_000);
  afterAll(async () => { await context?.close(); });

  it('updates the password, consumes the link and revokes sessions atomically', async () => {
    const account = await context.createAccount('atomic-recovery@example.test');
    const token = randomBytes(32).toString('base64url');
    const tokenHash = createHash('sha256').update(token).digest();
    const accessToken = 'synthetic-access-token';
    const accessTokenHash = createHash('sha256').update(accessToken).digest();
    const passwordHash = 'replacement-synthetic-password-hash';
    await context.pool.query(
      `INSERT INTO identity_recovery_tokens (id, account_id, token_hash, created_at, expires_at)
       VALUES ($1, $2, $3, now(), now() + interval '30 minutes')`,
      [randomUUID(), account.accountId, tokenHash],
    );
    await context.pool.query(
      `INSERT INTO identity_sessions (id, account_id, token_hash, created_at, expires_at)
       VALUES ($1, $2, $3, now(), now() + interval '24 hours')`,
      [randomUUID(), account.accountId, accessTokenHash],
    );

    await expect(recovery.complete(token, passwordHash)).resolves.toBe(true);

    const result = await context.pool.query(
      `SELECT accounts.password_hash, recovery.consumed_at, sessions.revoked_at
       FROM identity_accounts AS accounts
       JOIN identity_recovery_tokens AS recovery ON recovery.account_id = accounts.id
       JOIN identity_sessions AS sessions ON sessions.account_id = accounts.id
       WHERE accounts.id = $1`, [account.accountId],
    );
    expect(result.rows).toEqual([{
      password_hash: passwordHash,
      consumed_at: expect.any(Date),
      revoked_at: expect.any(Date),
    }]);
    await expect(recovery.complete(token, 'unused-password-hash')).resolves.toBe(false);
  });

  it('allows only one concurrent completion of the same link', async () => {
    const account = await context.createAccount('concurrent-reset@example.test');
    const token = randomBytes(32).toString('base64url');
    const tokenHash = createHash('sha256').update(token).digest();
    await context.pool.query(
      `INSERT INTO identity_recovery_tokens (id, account_id, token_hash, created_at, expires_at)
       VALUES ($1, $2, $3, now(), now() + interval '30 minutes')`,
      [randomUUID(), account.accountId, tokenHash],
    );

    const results = await Promise.all([
      recovery.complete(token, 'first-synthetic-password-hash'),
      recovery.complete(token, 'second-synthetic-password-hash'),
    ]);

    expect(results.filter(Boolean)).toHaveLength(1);
    expect((await context.pool.query(
      'SELECT password_hash FROM identity_accounts WHERE id = $1', [account.accountId],
    )).rows[0].password_hash).toMatch(/^(first|second)-synthetic-password-hash$/);
    expect((await context.pool.query(
      'SELECT consumed_at FROM identity_recovery_tokens WHERE token_hash = $1', [tokenHash],
    )).rows[0].consumed_at).not.toBeNull();
  });

  it('rolls back the password and link state if session revocation fails', async () => {
    const account = await context.createAccount('rollback-reset@example.test');
    const token = randomBytes(32).toString('base64url');
    const tokenHash = createHash('sha256').update(token).digest();
    const accessTokenHash = createHash('sha256').update('rollback-session').digest();
    await context.pool.query(
      `INSERT INTO identity_recovery_tokens (id, account_id, token_hash, created_at, expires_at)
       VALUES ($1, $2, $3, now(), now() + interval '30 minutes')`,
      [randomUUID(), account.accountId, tokenHash],
    );
    await context.pool.query(
      `INSERT INTO identity_sessions (id, account_id, token_hash, created_at, expires_at)
       VALUES ($1, $2, $3, now(), now() + interval '24 hours')`,
      [randomUUID(), account.accountId, accessTokenHash],
    );
    await context.pool.query(`
      CREATE FUNCTION fail_recovery_session_revocation() RETURNS trigger LANGUAGE plpgsql AS $$
      BEGIN RAISE EXCEPTION 'synthetic revocation failure'; END $$;
      CREATE TRIGGER fail_recovery_session_revocation BEFORE UPDATE ON identity_sessions
      FOR EACH ROW EXECUTE FUNCTION fail_recovery_session_revocation();
    `);

    await expect(recovery.complete(token, 'never-persist-this-password-hash')).rejects.toThrow();

    await context.pool.query('DROP TRIGGER fail_recovery_session_revocation ON identity_sessions');
    await context.pool.query('DROP FUNCTION fail_recovery_session_revocation()');
    const result = await context.pool.query(
      `SELECT accounts.password_hash, recovery.consumed_at
       FROM identity_accounts AS accounts
       JOIN identity_recovery_tokens AS recovery ON recovery.account_id = accounts.id
       WHERE accounts.id = $1`, [account.accountId],
    );
    expect(result.rows).toEqual([{ password_hash: account.passwordHash, consumed_at: null }]);
  });
});
