import { Logger } from '@nestjs/common';
import { randomUUID } from 'node:crypto';
import { startAccountRecoveryE2e } from '../../setup/account-recovery.fixture';

describe('account recovery privacy and organizational consistency', () => {
  let context: Awaited<ReturnType<typeof startAccountRecoveryE2e>>;
  const newPassword = 'a replacement synthetic password';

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

  async function recoveryToken(email: string): Promise<string> {
    expect((await post('recovery-requests', { email })).status).toBe(202);
    for (let attempt = 0; attempt < 100 && !context.messages.length; attempt++) {
      await new Promise(resolve => setTimeout(resolve, 50));
    }
    const link = context.messages.at(-1)?.text.match(/https?:\/\/\S+/)?.[0];
    if (!link) throw new Error('Recovery link was not delivered');
    return new URL(link).hash.slice(1);
  }

  it('keeps account identifiers and credentials out of responses and logs', async () => {
    const account = await context.createAccount('private-reset@example.test');
    const warn = jest.spyOn(Logger.prototype, 'warn').mockImplementation(() => {});
    const log = jest.spyOn(Logger.prototype, 'log').mockImplementation(() => {});
    try {
      const token = await recoveryToken(account.email);
      const response = await post('recovery-requests/completions', { token, newPassword });
      const body = await response.text();
      const diagnostics = JSON.stringify([...warn.mock.calls, ...log.mock.calls]);

      expect(response.status).toBe(204);
      expect(body).toBe('');
      expect(body).not.toContain(account.email);
      expect(body).not.toContain(token);
      expect(body).not.toContain(newPassword);
      expect(diagnostics).not.toContain(account.email);
      expect(diagnostics).not.toContain(token);
      expect(diagnostics).not.toContain(newPassword);
    } finally {
      warn.mockRestore();
      log.mockRestore();
    }
  });

  it('leaves the person’s organization membership unchanged after reset', async () => {
    const account = await context.createAccount('membership-reset@example.test');
    const organizationId = randomUUID();
    const membershipId = randomUUID();
    await context.pool.query(
      `WITH started AS (SELECT clock_timestamp() - interval '1 hour' AS at)
       INSERT INTO organization_registrations
         (requester_account_id, idempotency_key, organization_id, state, identified_at, expires_at,
          completed_at, accepted_terms, original_request_mac, original_request_mac_key_version,
          name, municipality, state_code, email, phone)
       SELECT 'synthetic-recovery-test', $1, $2, 'completed', at, at + interval '720 hours',
         at + interval '1 minute', true, $3, 1, 'Synthetic church', 'Recife', 'PE',
         'church@example.test', '+5500000000000' FROM started`,
      [randomUUID(), organizationId, Buffer.alloc(32, 1)],
    );
    await context.pool.query(
      `INSERT INTO organization_memberships (id, organization_id, account_id, is_administrator, started_at)
       VALUES ($1, $2, $3, true, now())`,
      [membershipId, organizationId, account.accountId],
    );
    const before = await context.pool.query(
      `SELECT organization_id, account_id, is_administrator, started_at, ended_at
       FROM organization_memberships WHERE id = $1`, [membershipId],
    );
    const token = await recoveryToken(account.email);

    expect((await post('recovery-requests/completions', { token, newPassword })).status).toBe(204);
    const after = await context.pool.query(
      `SELECT organization_id, account_id, is_administrator, started_at, ended_at
       FROM organization_memberships WHERE id = $1`, [membershipId],
    );
    expect(after.rows).toEqual(before.rows);
  });
});
