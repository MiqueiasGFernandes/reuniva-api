import { createHash, randomBytes, randomUUID } from 'node:crypto';
import { PgIdentityAccountRepository } from '../../../src/module/identity/infrastructure/pg-identity-account.repository';
import { PgAccountRecoveryRepository } from '../../../src/module/identity/infrastructure/pg-account-recovery.repository';
import { startAccountRecoveryE2e } from '../../setup/account-recovery.fixture';

describe('account recovery and session creation race', () => {
  let context: Awaited<ReturnType<typeof startAccountRecoveryE2e>>;
  let accounts: PgIdentityAccountRepository;
  let recovery: PgAccountRecoveryRepository;

  beforeAll(async () => {
    context = await startAccountRecoveryE2e();
    accounts = new PgIdentityAccountRepository(context.pool);
    recovery = context.app.get(PgAccountRecoveryRepository);
  }, 120_000);
  afterAll(async () => { await context?.close(); });

  it('revokes a session when login acquires the account lock before reset', async () => {
    const account = await context.createAccount('login-lock-first@example.test');
    const token = randomBytes(32).toString('base64url');
    const tokenHash = createHash('sha256').update(token).digest();
    const accessToken = randomBytes(32).toString('base64url');
    const accessTokenHash = createHash('sha256').update(accessToken).digest();
    await context.pool.query(
      `INSERT INTO identity_recovery_tokens (id, account_id, token_hash, created_at, expires_at)
       VALUES ($1, $2, $3, now(), now() + interval '30 minutes')`,
      [randomUUID(), account.accountId, tokenHash],
    );
    const client = await context.pool.connect();
    let reset: Promise<boolean>;
    try {
      await client.query('BEGIN');
      await client.query('SELECT id FROM identity_accounts WHERE id = $1 FOR UPDATE', [account.accountId]);
      await client.query(
        `INSERT INTO identity_sessions (id, account_id, token_hash, created_at, expires_at)
         VALUES ($1, $2, $3, now(), now() + interval '24 hours')`,
        [randomUUID(), account.accountId, accessTokenHash],
      );
      reset = recovery.complete(token, 'replacement-password-hash');
      await new Promise(resolve => setTimeout(resolve, 50));
      await client.query('COMMIT');
    } catch (error) {
      await client.query('ROLLBACK');
      throw error;
    } finally {
      client.release();
    }

    await expect(reset!).resolves.toBe(true);
    const session = await context.pool.query<{ revoked_at: Date | null }>(
      'SELECT revoked_at FROM identity_sessions WHERE token_hash = $1', [accessTokenHash],
    );
    expect(session.rows[0].revoked_at).not.toBeNull();
  });

  it('rejects a session when reset acquires the account lock before login persists it', async () => {
    const account = await context.createAccount('reset-lock-first@example.test');
    const accessToken = randomBytes(32).toString('base64url');
    const accessTokenHash = createHash('sha256').update(accessToken).digest();
    const client = await context.pool.connect();
    let login: Promise<boolean>;
    try {
      await client.query('BEGIN');
      await client.query('SELECT id FROM identity_accounts WHERE id = $1 FOR UPDATE', [account.accountId]);
      login = accounts.createSession(account.accountId, account.passwordHash, accessToken, Date.now());
      await new Promise(resolve => setTimeout(resolve, 50));
      await client.query(
        'UPDATE identity_accounts SET password_hash = $2, updated_at = clock_timestamp() WHERE id = $1',
        [account.accountId, 'replacement-password-hash'],
      );
      await client.query('COMMIT');
    } catch (error) {
      await client.query('ROLLBACK');
      throw error;
    } finally {
      client.release();
    }

    await expect(login!).resolves.toBe(false);
    expect((await context.pool.query(
      'SELECT id FROM identity_sessions WHERE token_hash = $1', [accessTokenHash],
    )).rowCount).toBe(0);
  });
});
