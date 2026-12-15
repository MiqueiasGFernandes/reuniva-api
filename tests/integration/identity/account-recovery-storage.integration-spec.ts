import { createHash, randomBytes, randomUUID } from 'node:crypto';
import { PgAccountRecoveryRepository } from '../../../src/module/identity/infrastructure/pg-account-recovery.repository';
import { startAccountRecoveryE2e } from '../../setup/account-recovery.fixture';

describe('account recovery persistence', () => {
  let context: Awaited<ReturnType<typeof startAccountRecoveryE2e>>;
  let recovery: PgAccountRecoveryRepository;

  beforeAll(async () => {
    context = await startAccountRecoveryE2e({ worker: false });
    recovery = context.app.get(PgAccountRecoveryRepository);
  });
  afterAll(async () => { await context?.close(); });

  it('stores only an account reference for active requests and a null account for unknown addresses', async () => {
    const account = await context.createAccount('active-recovery@example.test');
    const activeJob = randomUUID();
    const unknownJob = randomUUID();

    await expect(recovery.enqueue(account.email, activeJob, '192.0.2.10')).resolves.toBe(true);
    await expect(recovery.enqueue('unknown-recovery@example.test', unknownJob, '192.0.2.10')).resolves.toBe(true);

    const rows = await context.pool.query<{ id: string; account_id: string | null; key_version: number | null; payload: string }>(
      `SELECT id, account_id, key_version, row_to_json(jobs)::text AS payload
       FROM identity_recovery_delivery_jobs AS jobs WHERE id = ANY($1::uuid[]) ORDER BY id`,
      [[activeJob, unknownJob]],
    );
    expect(rows.rows).toEqual(expect.arrayContaining([
      expect.objectContaining({ id: activeJob, account_id: account.accountId, key_version: 1 }),
      expect.objectContaining({ id: unknownJob, account_id: null, key_version: null }),
    ]));
    expect(rows.rows.every(row => !row.payload.includes(account.email))).toBe(true);
    expect(rows.rows.every(row => !row.payload.includes('unknown-recovery@example.test'))).toBe(true);
    expect(rows.rows.every(row => !row.payload.includes('token'))).toBe(true);
  });

  it('replaces the active token and cancels earlier delivery jobs atomically', async () => {
    const account = await context.createAccount('replacement-recovery@example.test');
    const previous = randomUUID();
    const current = randomUUID();
    await recovery.enqueue(account.email, previous, '192.0.2.11');
    await context.pool.query(
      `INSERT INTO identity_recovery_tokens (id, account_id, token_hash, created_at, expires_at)
       VALUES ($1, $2, $3, now(), now() + interval '30 minutes')`,
      [previous, account.accountId, randomBytes(32)],
    );

    await expect(recovery.enqueue(account.email, current, '192.0.2.11')).resolves.toBe(true);

    const jobs = await context.pool.query<{ id: string; state: string }>(
      'SELECT id, state FROM identity_recovery_delivery_jobs WHERE id = ANY($1::uuid[]) ORDER BY id',
      [[previous, current]],
    );
    const token = await context.pool.query<{ invalidated_at: Date | null }>(
      'SELECT invalidated_at FROM identity_recovery_tokens WHERE id = $1', [previous],
    );
    expect(jobs.rows).toEqual(expect.arrayContaining([
      { id: previous, state: 'cancelled' },
      { id: current, state: 'pending' },
    ]));
    expect(token.rows[0].invalidated_at).not.toBeNull();
  });

  it('shares fixed request and completion windows across repository instances', async () => {
    const anotherInstance = new PgAccountRecoveryRepository(context.pool, {
      currentVersion: 1,
      keys: new Map([[1, Buffer.alloc(32, 1)]]),
    });
    const requestResults = await Promise.all(Array.from({ length: 6 }, (_, index) =>
      (index % 2 ? recovery : anotherInstance).enqueue(
        `rate-${index}@example.test`, randomUUID(), '192.0.2.12',
      )));
    const completionResults = await Promise.all(Array.from({ length: 31 }, (_, index) =>
      (index % 2 ? recovery : anotherInstance).allowCompletion('192.0.2.13')));

    expect(requestResults.filter(Boolean)).toHaveLength(5);
    expect(completionResults.filter(Boolean)).toHaveLength(30);
  });

  it('claims pending work exclusively and reclaims an expired lease', async () => {
    const account = await context.createAccount('lease-recovery@example.test');
    const jobId = randomUUID();
    await recovery.enqueue(account.email, jobId, '192.0.2.14');

    const firstClaim = await recovery.claimDeliveryJobs();
    expect(firstClaim.find(job => job.id === jobId)).toMatchObject({
      accountId: account.accountId,
      keyVersion: 1,
      attempts: 1,
    });
    expect((await recovery.claimDeliveryJobs()).some(job => job.id === jobId)).toBe(false);

    await context.pool.query(
      `UPDATE identity_recovery_delivery_jobs SET lease_until = now() - interval '1 second' WHERE id = $1`,
      [jobId],
    );
    const recovered = await recovery.claimDeliveryJobs();
    expect(recovered.find(job => job.id === jobId)?.attempts).toBe(2);
    await recovery.markDelivered(jobId, 1);
    expect((await context.pool.query<{ state: string }>(
      'SELECT state FROM identity_recovery_delivery_jobs WHERE id = $1', [jobId],
    )).rows[0].state).toBe('processing');
    await recovery.markDelivered(jobId, 2);
    expect((await context.pool.query<{ state: string }>(
      'SELECT state FROM identity_recovery_delivery_jobs WHERE id = $1', [jobId],
    )).rows[0].state).toBe('delivered');
  });

  it('persists only the token hash and reuses the same prepared delivery after a retry', async () => {
    const account = await context.createAccount('persisted-token@example.test');
    const jobId = randomUUID();
    const token = randomBytes(32).toString('base64url');
    const tokenHash = createHash('sha256').update(token).digest();
    await recovery.enqueue(account.email, jobId, '192.0.2.15');
    const claimed = (await recovery.claimDeliveryJobs()).find(job => job.id === jobId)!;

    await expect(recovery.prepareDelivery(jobId, claimed.attempts, token)).resolves.toBe(account.email);
    const before = await context.pool.query<{ token_hash: Buffer; created_at: Date; expires_at: Date }>(
      'SELECT token_hash, created_at, expires_at FROM identity_recovery_tokens WHERE id = $1', [jobId],
    );
    await expect(recovery.prepareDelivery(jobId, claimed.attempts, token)).resolves.toBe(account.email);
    const after = await context.pool.query<{ token_hash: Buffer; created_at: Date; expires_at: Date }>(
      'SELECT token_hash, created_at, expires_at FROM identity_recovery_tokens WHERE id = $1', [jobId],
    );
    const job = await context.pool.query<{ content: string }>(
      'SELECT row_to_json(jobs)::text AS content FROM identity_recovery_delivery_jobs AS jobs WHERE id = $1', [jobId],
    );
    expect(before.rows).toEqual([{ token_hash: tokenHash, created_at: expect.any(Date), expires_at: expect.any(Date) }]);
    expect(after.rows).toEqual(before.rows);
    expect(job.rows[0].content).not.toContain(account.email);
    expect(job.rows[0].content).not.toContain(tokenHash.toString('hex'));
  });

  it.each([false, true])('handles a fifth attempt with expired link = %s', async expired => {
    const account = await context.createAccount(`fifth-recovery-${expired}@example.test`);
    const jobId = randomUUID();
    await context.pool.query(
      `INSERT INTO identity_recovery_delivery_jobs
         (id, account_id, key_version, state, attempts, available_at, lease_until, created_at, updated_at)
       VALUES ($1, $2, 1, 'processing', 5, now(), now() - interval '1 second', now(), now())`,
      [jobId, account.accountId],
    );
    await context.pool.query(
      `INSERT INTO identity_recovery_tokens (id, account_id, token_hash, created_at, expires_at)
       VALUES ($1, $2, $3, now() - $4::interval, now() - $4::interval + interval '30 minutes')`,
      [jobId, account.accountId, randomBytes(32), expired ? '30 minutes' : '0 seconds'],
    );

    await recovery.retryDelivery(jobId, 5);

    const job = await context.pool.query<{ state: string; lease_until: Date | null }>(
      'SELECT state, lease_until FROM identity_recovery_delivery_jobs WHERE id = $1', [jobId],
    );
    const token = await context.pool.query<{ invalidated_at: Date | null }>(
      'SELECT invalidated_at FROM identity_recovery_tokens WHERE id = $1', [jobId],
    );
    expect(job.rows[0]).toEqual({ state: expired ? 'failed' : 'pending', lease_until: null });
    expect(token.rows[0].invalidated_at !== null).toBe(expired);
  });
});
