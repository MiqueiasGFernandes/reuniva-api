import { createHash } from 'node:crypto';
import { startAccountRecoveryE2e } from '../../setup/account-recovery.fixture';

describe('account recovery completion', () => {
  let context: Awaited<ReturnType<typeof startAccountRecoveryE2e>>;
  const newPassword = 'a different synthetic password';

  beforeAll(async () => { context = await startAccountRecoveryE2e(); }, 120_000);
  afterAll(async () => { await context?.close(); });
  beforeEach(async () => {
    context.messages.length = 0;
    await context.pool.query('DELETE FROM identity_recovery_delivery_jobs');
    await context.pool.query('DELETE FROM identity_recovery_tokens');
    await context.pool.query('DELETE FROM identity_recovery_rate_limits');
  });

  function post(path: string, body: unknown) {
    return fetch(`${context.url}/api/v1/identity/${path}`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(body),
    });
  }

  async function requestToken(email: string): Promise<string> {
    const response = await post('recovery-requests', { email });
    expect(response.status).toBe(202);
    for (let attempt = 0; attempt < 100 && !context.messages.length; attempt++) {
      await new Promise(resolve => setTimeout(resolve, 50));
    }
    const message = context.messages.at(-1);
    if (!message) {
      const jobs = await context.pool.query(
        'SELECT state, attempts, available_at, lease_until FROM identity_recovery_delivery_jobs ORDER BY created_at DESC LIMIT 1',
      );
      throw new Error(`Recovery message was not delivered: ${JSON.stringify(jobs.rows)}`);
    }
    const link = message.text.match(/https?:\/\/\S+/)?.[0];
    if (!link) throw new Error('Recovery link was missing');
    return new URL(link).hash.slice(1);
  }

  it('changes the password once and revokes existing sessions', async () => {
    const account = await context.createAccount('reset-success@example.test');
    const oldSession = await post('sessions', { email: account.email, password: account.password });
    const { accessToken } = await oldSession.json() as { accessToken: string };
    const token = await requestToken(account.email);

    expect((await post('recovery-requests/completions', { token, newPassword })).status).toBe(204);
    const session = await context.pool.query<{ revoked_at: Date | null }>(
      'SELECT revoked_at FROM identity_sessions WHERE token_hash = $1',
      [createHash('sha256').update(accessToken).digest()],
    );
    expect(session.rows[0].revoked_at).not.toBeNull();
    expect((await post('sessions', { email: account.email, password: account.password })).status).toBe(401);
    expect((await post('sessions', { email: account.email, password: newPassword })).status).toBe(200);
    expect((await post('recovery-requests/completions', { token, newPassword })).status).toBe(400);
  });

  it('rejects invalid and expired links without changing the account', async () => {
    const account = await context.createAccount('reset-expired@example.test');
    const token = await requestToken(account.email);
    await context.pool.query(
      `WITH expired AS (SELECT clock_timestamp() AS at)
       UPDATE identity_recovery_tokens SET created_at = expired.at - interval '30 minutes', expires_at = expired.at
       FROM expired WHERE account_id = $1`,
      [account.accountId],
    );

    expect((await post('recovery-requests/completions', { token, newPassword })).status).toBe(400);
    expect((await post('recovery-requests/completions', { token: 'A'.repeat(43), newPassword })).status).toBe(400);
    const unchanged = await context.pool.query<{ password_hash: string }>(
      'SELECT password_hash FROM identity_accounts WHERE id = $1', [account.accountId],
    );
    expect(unchanged.rows[0].password_hash).toBe(account.passwordHash);
  });

  it('issues a usable replacement after the previous link expires', async () => {
    const account = await context.createAccount('reset-after-expiry@example.test');
    const first = await requestToken(account.email);
    await context.pool.query(
      `UPDATE identity_recovery_tokens
       SET created_at = now() - interval '31 minutes', expires_at = now() - interval '1 minute'
       WHERE account_id = $1`, [account.accountId],
    );
    context.messages.length = 0;
    const next = await requestToken(account.email);

    expect(next).not.toBe(first);
    expect((await post('recovery-requests/completions', { token: next, newPassword })).status).toBe(204);
  });

  it('invalidates a previous link immediately when another request is accepted', async () => {
    const account = await context.createAccount('reset-replaced@example.test');
    const firstToken = await requestToken(account.email);
    const secondRequest = await post('recovery-requests', { email: account.email });

    expect(secondRequest.status).toBe(202);
    expect((await post('recovery-requests/completions', { token: firstToken, newPassword })).status).toBe(400);
  });

  it('validates completion shape before applying the 30 per-minute limit', async () => {
    // Waiting for the next database minute can take up to ten seconds.
    for (;;) {
      const { rows: [{ second }] } = await context.pool.query<{ second: number }>(
        'SELECT floor(extract(epoch FROM clock_timestamp()))::integer % 60 AS second',
      );
      if (second < 50) break;
      await new Promise(resolve => setTimeout(resolve, 500));
    }

    expect((await post('recovery-requests/completions', { token: 'invalid', newPassword })).status).toBe(400);
    expect((await context.pool.query(
      "SELECT 1 FROM identity_recovery_rate_limits WHERE operation = 'completion'",
    )).rowCount).toBe(0);
    expect((await post('recovery-requests/completions', { token: 'A'.repeat(43), newPassword })).status).toBe(400);
    const { rows: [limit] } = await context.pool.query<{ source_digest: Buffer }>(
      "SELECT source_digest FROM identity_recovery_rate_limits WHERE operation = 'completion'",
    );
    await context.pool.query(
      `UPDATE identity_recovery_rate_limits SET attempts = 29
       WHERE operation = 'completion' AND source_digest = $1`, [limit.source_digest],
    );
    expect((await post('recovery-requests/completions', { token: 'A'.repeat(43), newPassword })).status).toBe(400);
    expect((await post('recovery-requests/completions', { token: 'A'.repeat(43), newPassword })).status).toBe(429);
  }, 30_000);
});
