import { createHash, createHmac } from 'node:crypto';
import { Inject, Injectable } from '@nestjs/common';
import type { Pool, PoolClient } from 'pg';
import { REGISTRATION_MAC_KEYS, type RegistrationMacKeysDto } from '../../organizations/application/dtos/registration-mac-keys.dto';
import { REGISTRATION_POOL } from '../../organizations/infrastructure/registration-pool.token';
import type { IAccountRecoveryRepositoryPort, RecoveryDeliveryJob } from '../application/ports/account-recovery.repository';

const REQUEST_WINDOW_SECONDS = 900;
const REQUEST_LIMIT = 5;
const COMPLETION_WINDOW_SECONDS = 60;
const COMPLETION_LIMIT = 30;

@Injectable()
export class PgAccountRecoveryRepository implements IAccountRecoveryRepositoryPort {
  constructor(
    @Inject(REGISTRATION_POOL) private readonly pool: Pool | null,
    @Inject(REGISTRATION_MAC_KEYS) private readonly macKeys: RegistrationMacKeysDto,
  ) {}

  async enqueue(email: string, intentId: string, sourceIp: string): Promise<boolean> {
    return this.transaction(async client => {
      if (!await this.recordAttempt(client, 'request', sourceIp)) return false;
      const normalizedEmail = email.trim().toLowerCase();
      const { rows: [account] } = await client.query<{ id: string; email: string; state: string }>(
        `SELECT id, email, state FROM identity_accounts WHERE email = $1 FOR UPDATE`,
        [normalizedEmail],
      );
      const activeAccount = account?.state === 'active' ? account : null;
      const { rows: [{ requested_at: requestedAt }] } = await client.query<{ requested_at: Date }>(
        'SELECT clock_timestamp() AS requested_at',
      );

      if (activeAccount) {
        await client.query(
          `UPDATE identity_recovery_tokens SET invalidated_at = $2
           WHERE account_id = $1 AND consumed_at IS NULL AND invalidated_at IS NULL`,
          [activeAccount.id, requestedAt],
        );
        await client.query(
          `UPDATE identity_recovery_delivery_jobs SET state = 'cancelled', lease_until = NULL, updated_at = $2
           WHERE account_id = $1 AND state IN ('pending', 'processing')`,
          [activeAccount.id, requestedAt],
        );
      }

      await client.query(
        `INSERT INTO identity_recovery_delivery_jobs
           (id, account_id, key_version, state, attempts, available_at, created_at, updated_at)
         VALUES ($1, $2, $3, 'pending', 0, $4, $4, $4)`,
        [intentId, activeAccount?.id ?? null, activeAccount ? this.currentKeyVersion() : null, requestedAt],
      );
      return true;
    });
  }

  async allowCompletion(sourceIp: string): Promise<boolean> {
    return this.transaction(client => this.recordAttempt(client, 'completion', sourceIp));
  }

  async claimDeliveryJobs(): Promise<RecoveryDeliveryJob[]> {
    if (!this.pool) throw new Error('Identity database unavailable');
    const result = await this.pool.query<{
      id: string; account_id: string | null; key_version: number | null; attempts: number;
    }>(
      `WITH candidates AS (
         SELECT id FROM identity_recovery_delivery_jobs
         WHERE (
           (state = 'pending' AND available_at <= clock_timestamp())
           OR (state = 'processing' AND lease_until <= clock_timestamp())
         )
         ORDER BY available_at, created_at
         FOR UPDATE SKIP LOCKED
         LIMIT 10
       )
       UPDATE identity_recovery_delivery_jobs AS jobs
       SET state = 'processing', attempts = jobs.attempts + 1,
           lease_until = clock_timestamp() + interval '60 seconds', updated_at = clock_timestamp()
       FROM candidates WHERE jobs.id = candidates.id
       RETURNING jobs.id, jobs.account_id, jobs.key_version, jobs.attempts`,
    );
    return result.rows.map(row => ({
      id: row.id,
      accountId: row.account_id,
      keyVersion: row.key_version,
      attempts: row.attempts,
    }));
  }

  async prepareDelivery(intentId: string, attempts: number, rawToken: string | null): Promise<string | null> {
    return this.transaction(async client => {
      const { rows: [initialJob] } = await client.query<{ account_id: string | null }>(
        'SELECT account_id FROM identity_recovery_delivery_jobs WHERE id = $1', [intentId],
      );
      if (!initialJob) return null;
      if (!initialJob.account_id) {
        await client.query(
          `UPDATE identity_recovery_delivery_jobs SET state = 'delivered', lease_until = NULL,
             updated_at = clock_timestamp() WHERE id = $1 AND state = 'processing' AND attempts = $2
               AND lease_until > clock_timestamp()`,
          [intentId, attempts],
        );
        return null;
      }

      const { rows: [account] } = await client.query<{ email: string; state: string }>(
        'SELECT email, state FROM identity_accounts WHERE id = $1 FOR UPDATE', [initialJob.account_id],
      );
      const { rows: [job] } = await client.query<{
        id: string; account_id: string; state: string; attempts: number; lease_active: boolean;
      }>(
        `SELECT id, account_id, state, attempts, lease_until > clock_timestamp() AS lease_active
         FROM identity_recovery_delivery_jobs WHERE id = $1 FOR UPDATE`,
        [intentId],
      );
      if (!job || job.state !== 'processing' || job.attempts !== attempts || !job.lease_active) return null;
      if (!account || account.state !== 'active') {
        await client.query(
          `UPDATE identity_recovery_delivery_jobs SET state = 'cancelled', lease_until = NULL,
             updated_at = clock_timestamp() WHERE id = $1`, [intentId],
        );
        return null;
      }
      if (!rawToken) throw new Error('Recovery delivery token unavailable');
      const tokenHash = createHash('sha256').update(rawToken).digest();

      const { rows: [token] } = await client.query<{
        invalidated_at: Date | null; token_hash: Buffer; still_valid: boolean;
      }>(
        `INSERT INTO identity_recovery_tokens (id, account_id, token_hash, created_at, expires_at)
         SELECT $1, $2, $3, issued_at, issued_at + interval '30 minutes'
         FROM (SELECT clock_timestamp() AS issued_at) AS issuance
         ON CONFLICT (id) DO UPDATE SET token_hash = identity_recovery_tokens.token_hash
         RETURNING invalidated_at, token_hash, expires_at > clock_timestamp() AS still_valid`,
        [intentId, job.account_id, tokenHash],
      );
      if (token.invalidated_at || !token.still_valid || !token.token_hash.equals(tokenHash)) {
        await client.query(
          `UPDATE identity_recovery_delivery_jobs SET state = 'cancelled', lease_until = NULL,
             updated_at = clock_timestamp() WHERE id = $1 AND state = 'processing' AND attempts = $2`,
          [intentId, attempts],
        );
        return null;
      }
      return account.email;
    });
  }

  async markDelivered(intentId: string, attempts: number): Promise<void> {
    await this.poolOrThrow().query(
      `UPDATE identity_recovery_delivery_jobs SET state = 'delivered', lease_until = NULL,
         updated_at = clock_timestamp() WHERE id = $1 AND state = 'processing' AND attempts = $2
           AND lease_until > clock_timestamp()`, [intentId, attempts],
    );
  }

  async retryDelivery(intentId: string, attempts: number): Promise<void> {
    await this.updateDeliveryFailure(intentId, attempts, false);
  }

  async failDelivery(intentId: string, attempts: number): Promise<void> {
    await this.updateDeliveryFailure(intentId, attempts, true);
  }

  async complete(token: string, passwordHash: string): Promise<boolean> {
    const tokenHash = createHash('sha256').update(token).digest();
    return this.transaction(async client => {
      const { rows: [owner] } = await client.query<{ account_id: string }>(
        'SELECT account_id FROM identity_recovery_tokens WHERE token_hash = $1', [tokenHash],
      );
      if (!owner) return false;
      const { rows: [account] } = await client.query<{ state: string }>(
        'SELECT state FROM identity_accounts WHERE id = $1 FOR UPDATE', [owner.account_id],
      );
      if (!account || account.state !== 'active') return false;
      const { rows: [token] } = await client.query<{
        id: string; consumed_at: Date | null; invalidated_at: Date | null; still_valid: boolean;
      }>(
        `SELECT id, consumed_at, invalidated_at, expires_at > clock_timestamp() AS still_valid
         FROM identity_recovery_tokens WHERE token_hash = $1 AND account_id = $2 FOR UPDATE`,
        [tokenHash, owner.account_id],
      );
      if (!token || token.consumed_at || token.invalidated_at || !token.still_valid) return false;
      const { rows: [{ completed_at: completedAt }] } = await client.query<{ completed_at: Date }>(
        'SELECT clock_timestamp() AS completed_at',
      );
      await client.query(
        'UPDATE identity_accounts SET password_hash = $2, updated_at = $3 WHERE id = $1',
        [owner.account_id, passwordHash, completedAt],
      );
      await client.query(
        'UPDATE identity_recovery_tokens SET consumed_at = $2 WHERE id = $1', [token.id, completedAt],
      );
      await client.query(
        'UPDATE identity_sessions SET revoked_at = $2 WHERE account_id = $1 AND revoked_at IS NULL',
        [owner.account_id, completedAt],
      );
      return true;
    });
  }

  async cleanup(): Promise<void> {
    if (!this.pool) return;
    await this.pool.query(
      `UPDATE identity_recovery_delivery_jobs SET state = 'failed', lease_until = NULL,
         updated_at = clock_timestamp()
       WHERE (state = 'pending' OR (state = 'processing' AND lease_until <= clock_timestamp()))
         AND EXISTS (
           SELECT 1 FROM identity_recovery_tokens AS tokens
           WHERE tokens.id = identity_recovery_delivery_jobs.id AND tokens.expires_at <= clock_timestamp()
         )`,
    );
    await this.pool.query(
      `UPDATE identity_recovery_tokens SET invalidated_at = clock_timestamp()
       FROM identity_recovery_delivery_jobs AS jobs
       WHERE jobs.id = identity_recovery_tokens.id AND jobs.state = 'failed'
         AND identity_recovery_tokens.consumed_at IS NULL AND identity_recovery_tokens.invalidated_at IS NULL`,
    );
    await this.pool.query(
      `DELETE FROM identity_recovery_delivery_jobs
       WHERE state IN ('delivered', 'cancelled', 'failed') AND updated_at <= clock_timestamp() - interval '168 hours'`,
    );
    await this.pool.query(
      `DELETE FROM identity_recovery_tokens
       WHERE coalesce(consumed_at, invalidated_at, expires_at) <= clock_timestamp() - interval '168 hours'`,
    );
    await this.pool.query(
      `DELETE FROM identity_recovery_rate_limits
       WHERE window_started_at < clock_timestamp() - interval '15 minutes'`,
    );
  }

  private async updateDeliveryFailure(intentId: string, attempts: number, rejected: boolean): Promise<void> {
    await this.transaction(async client => {
      const { rows: [initialJob] } = await client.query<{ account_id: string | null; attempts: number }>(
        'SELECT account_id, attempts FROM identity_recovery_delivery_jobs WHERE id = $1', [intentId],
      );
      if (!initialJob) return;
      if (initialJob.account_id) {
        await client.query('SELECT id FROM identity_accounts WHERE id = $1 FOR UPDATE', [initialJob.account_id]);
      }
      const { rows: [job] } = await client.query<{ attempts: number; state: string; link_expired: boolean }>(
        `SELECT attempts, state, EXISTS (
           SELECT 1 FROM identity_recovery_tokens WHERE id = $1 AND expires_at <= clock_timestamp()
         ) AS link_expired FROM identity_recovery_delivery_jobs WHERE id = $1 FOR UPDATE`, [intentId],
      );
      if (!job || job.state !== 'processing' || job.attempts !== attempts) return;
      const terminal = rejected || job.link_expired;
      if (terminal) {
        await client.query(
          `UPDATE identity_recovery_delivery_jobs SET state = 'failed', lease_until = NULL,
             updated_at = clock_timestamp() WHERE id = $1 AND attempts = $2`, [intentId, attempts],
        );
        await client.query(
          `UPDATE identity_recovery_tokens SET invalidated_at = clock_timestamp()
           WHERE id = $1 AND consumed_at IS NULL AND invalidated_at IS NULL`, [intentId],
        );
        return;
      }
      await client.query(
        `UPDATE identity_recovery_delivery_jobs
         SET state = 'pending', lease_until = NULL,
             available_at = clock_timestamp() + make_interval(secs => least(5 * power(2, least(attempts - 1, 8))::integer, 900)),
             updated_at = clock_timestamp()
         WHERE id = $1 AND attempts = $2`, [intentId, attempts],
      );
    });
  }

  private async recordAttempt(client: PoolClient, operation: 'request' | 'completion', sourceIp: string): Promise<boolean> {
    const key = this.macKeys.keys.get(this.currentKeyVersion());
    if (!key || key.length !== 32) throw new Error('Recovery rate limiter requires an HMAC key');
    const digest = createHmac('sha256', key).update(`identity-recovery-rate:${sourceIp}`).digest();
    const windowSeconds = operation === 'request' ? REQUEST_WINDOW_SECONDS : COMPLETION_WINDOW_SECONDS;
    const limit = operation === 'request' ? REQUEST_LIMIT : COMPLETION_LIMIT;
    const result = await client.query(
      `INSERT INTO identity_recovery_rate_limits (operation, source_digest, window_started_at, attempts)
       VALUES ($1, $2, to_timestamp(floor(extract(epoch FROM clock_timestamp()) / $3) * $3), 1)
       ON CONFLICT (operation, source_digest, window_started_at) DO UPDATE
         SET attempts = identity_recovery_rate_limits.attempts + 1
         WHERE identity_recovery_rate_limits.attempts < $4
       RETURNING attempts`,
      [operation, digest, windowSeconds, limit],
    );
    return result.rowCount === 1;
  }

  private currentKeyVersion(): number {
    const version = this.macKeys.currentVersion;
    if (!Number.isSafeInteger(version) || version < 1 || !this.macKeys.keys.has(version)) {
      throw new Error('Recovery rate limiter requires an HMAC key');
    }
    return version;
  }

  private poolOrThrow(): Pool {
    if (!this.pool) throw new Error('Identity database unavailable');
    return this.pool;
  }

  private async transaction<T>(work: (client: PoolClient) => Promise<T>): Promise<T> {
    const client = await this.poolOrThrow().connect();
    try {
      await client.query('BEGIN');
      const result = await work(client);
      await client.query('COMMIT');
      return result;
    } catch (error) {
      await client.query('ROLLBACK');
      throw error;
    } finally {
      client.release();
    }
  }
}
