import { EmailDeliveryRejectedError } from '../../../src/module/identity/application/ports/email-gateway.port';
import { Logger } from '@nestjs/common';
import { startAccountRecoveryE2e } from '../../setup/account-recovery.fixture';

describe('account recovery requests', () => {
  let context: Awaited<ReturnType<typeof startAccountRecoveryE2e>>;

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

  async function waitForMessages(count: number): Promise<void> {
    for (let attempt = 0; attempt < 100 && context.messages.length < count; attempt++) {
      await new Promise(resolve => setTimeout(resolve, 50));
    }
  }

  it('returns the same accepted response for active and unknown addresses before delivery finishes', async () => {
    const account = await context.createAccount('known-recovery@example.test');
    let releaseDelivery!: () => void;
    const pendingDelivery = new Promise<void>(resolve => { releaseDelivery = resolve; });
    context.holdDelivery(pendingDelivery);

    const active = await post('recovery-requests', { email: account.email });
    const activeBody = await active.text();
    const unknown = await post('recovery-requests', { email: 'unknown-recovery@example.test' });
    const unknownBody = await unknown.text();
    await waitForMessages(1);

    expect(active.status).toBe(202);
    expect(unknown.status).toBe(202);
    expect(activeBody).toBe(unknownBody);
    expect(context.messages).toHaveLength(1);
    expect(context.messages[0]).toMatchObject({ to: account.email });
    expect(context.messages[0].text).toContain('/api/v1/identity/recovery-requests/completions#');
    expect(context.messages[0].text).not.toContain(account.password);
    const job = await context.pool.query<{ id: string }>(
      'SELECT id FROM identity_recovery_delivery_jobs WHERE account_id = $1', [account.accountId],
    );
    expect(context.messages[0].idempotencyKey).toBe(`identity-recovery/${job.rows[0].id}`);
    releaseDelivery();
    context.holdDelivery(undefined);
  });

  it('accepts a request for a closed account without sending a message', async () => {
    const account = await context.createAccount('closed-recovery@example.test', 'closed');

    expect((await post('recovery-requests', { email: account.email })).status).toBe(202);
    for (let attempt = 0; attempt < 100; attempt++) {
      const job = await context.pool.query<{ state: string }>(
        'SELECT state FROM identity_recovery_delivery_jobs ORDER BY created_at DESC LIMIT 1',
      );
      if (job.rows[0]?.state === 'delivered') break;
      await new Promise(resolve => setTimeout(resolve, 50));
    }
    expect(context.messages).toHaveLength(0);
    const job = await context.pool.query<{ account_id: string | null }>(
      'SELECT account_id FROM identity_recovery_delivery_jobs ORDER BY created_at DESC LIMIT 1',
    );
    expect(job.rows[0].account_id).toBeNull();
  });

  it('serializes concurrent requests and leaves one live delivery job', async () => {
    const account = await context.createAccount('concurrent-recovery@example.test');
    const responses = await Promise.all([
      post('recovery-requests', { email: account.email }),
      post('recovery-requests', { email: account.email }),
    ]);
    const liveJobs = await context.pool.query<{ id: string }>(
      `SELECT id FROM identity_recovery_delivery_jobs
       WHERE account_id = $1 AND state IN ('pending', 'processing')`,
      [account.accountId],
    );
    const activeTokens = await context.pool.query(
      `SELECT id FROM identity_recovery_tokens
       WHERE account_id = $1 AND consumed_at IS NULL AND invalidated_at IS NULL`,
      [account.accountId],
    );

    expect(responses.map(response => response.status)).toEqual([202, 202]);
    expect(liveJobs.rows).toHaveLength(1);
    expect(activeTokens.rows.length).toBeLessThanOrEqual(1);
  });

  it('rejects malformed requests before they consume the request limit', async () => {
    const invalid = await post('recovery-requests', { email: 'not-an-email' });
    expect(invalid.status).toBe(400);
    for (let attempt = 0; attempt < 5; attempt++) {
      expect((await post('recovery-requests', { email: `valid-${attempt}@example.test` })).status).toBe(202);
    }
    expect((await post('recovery-requests', { email: 'sixth@example.test' })).status).toBe(429);
  });

  it('serves a non-cacheable recovery form without exposing the token in the request path', async () => {
    const response = await fetch(`${context.url}/api/v1/identity/recovery-requests/completions`);
    const html = await response.text();
    expect(response.status).toBe(200);
    expect(response.headers.get('cache-control')).toBe('no-store');
    expect(response.headers.get('referrer-policy')).toBe('no-referrer');
    expect(response.headers.get('content-security-policy')).toContain("script-src 'sha256-");
    expect(html).toContain('history.replaceState');
    expect(html).toContain('Redefinir senha');
  });

  it('does not put recovery addresses or tokens in operational logs', async () => {
    const account = await context.createAccount('private-recovery@example.test');
    const warn = jest.spyOn(Logger.prototype, 'warn').mockImplementation(() => {});
    const log = jest.spyOn(Logger.prototype, 'log').mockImplementation(() => {});
    try {
      await post('recovery-requests', { email: account.email });
      await waitForMessages(1);
      const diagnostics = JSON.stringify([...warn.mock.calls, ...log.mock.calls]);
      expect(diagnostics).not.toContain(account.email);
      expect(diagnostics).not.toContain(context.messages[0]?.text.match(/#[A-Za-z0-9_-]{43}/)?.[0] ?? 'never-match');
      expect(diagnostics).not.toContain(account.password);
    } finally {
      warn.mockRestore();
      log.mockRestore();
    }
  });

  it('ends delivery and invalidates the link after a definitive rejection', async () => {
    const account = await context.createAccount('rejected-recovery@example.test');
    context.failDelivery(new EmailDeliveryRejectedError('synthetic rejection'));

    expect((await post('recovery-requests', { email: account.email })).status).toBe(202);
    await waitForMessages(1);
    const link = context.messages[0]?.text.match(/https?:\/\/\S+/)?.[0];
    expect(link).toBeDefined();
    const token = new URL(link!).hash.slice(1);
    for (let attempt = 0; attempt < 100; attempt++) {
      const job = await context.pool.query(
        `SELECT state FROM identity_recovery_delivery_jobs WHERE account_id = $1`, [account.accountId],
      );
      if (job.rows[0]?.state === 'failed') break;
      await new Promise(resolve => setTimeout(resolve, 50));
    }
    const job = await context.pool.query(
      `SELECT state FROM identity_recovery_delivery_jobs WHERE account_id = $1`, [account.accountId],
    );
    expect(job.rows[0]?.state).toBe('failed');
    expect((await post('recovery-requests/completions', { token, newPassword: account.password })).status).toBe(400);
  });

  it('retries a transient delivery after restart with the same token and idempotency key', async () => {
    const account = await context.createAccount('retry-recovery@example.test');
    context.failDelivery(new Error('synthetic transient provider failure'));

    expect((await post('recovery-requests', { email: account.email })).status).toBe(202);
    await waitForMessages(1);
    const first = context.messages[0];
    expect(first).toBeDefined();
    await context.restartRecoveryWorker();
    for (let attempt = 0; attempt < 200 && context.messages.length < 2; attempt++) {
      await new Promise(resolve => setTimeout(resolve, 50));
    }

    expect(context.messages).toHaveLength(2);
    expect(context.messages[1].idempotencyKey).toBe(first.idempotencyKey);
    expect(context.messages[1].text).toBe(first.text);
  }, 30_000);
});

it('delivers a queued recovery email after restarting the application', async () => {
  const context = await startAccountRecoveryE2e({ worker: false });
  try {
    const account = await context.createAccount('restart-recovery@example.test');
    const response = await fetch(`${context.url}/api/v1/identity/recovery-requests`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email: account.email }),
    });
    expect(response.status).toBe(202);
    expect(context.messages).toHaveLength(0);

    await context.restartRecoveryWorker();
    for (let attempt = 0; attempt < 100 && !context.messages.length; attempt++) {
      await new Promise(resolve => setTimeout(resolve, 50));
    }
    expect(context.messages).toHaveLength(1);
    expect(context.messages[0].to).toBe(account.email);
  } finally {
    await context.close();
  }
}, 120_000);
