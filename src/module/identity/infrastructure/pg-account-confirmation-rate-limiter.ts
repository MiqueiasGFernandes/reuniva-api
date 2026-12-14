import { createHmac } from 'node:crypto';
import { Inject, Injectable } from '@nestjs/common';
import type { Pool } from 'pg';
import { REGISTRATION_MAC_KEYS, type RegistrationMacKeysDto } from '../../organizations/application/dtos/registration-mac-keys.dto';
import { REGISTRATION_POOL } from '../../organizations/infrastructure/registration-pool.token';
import type { IAccountConfirmationRateLimiterPort } from '../application/ports/account-confirmation-rate-limiter.port';

@Injectable()
export class PgAccountConfirmationRateLimiter implements IAccountConfirmationRateLimiterPort {
  constructor(
    @Inject(REGISTRATION_POOL) private readonly pool: Pool | null,
    @Inject(REGISTRATION_MAC_KEYS) private readonly macKeys: RegistrationMacKeysDto,
  ) {}

  async allow(ip: string): Promise<boolean> {
    if (!this.pool) throw new Error('Confirmation rate limiter requires PostgreSQL');
    const key = this.macKeys.keys.get(this.macKeys.currentVersion);
    if (!key) throw new Error('Confirmation rate limiter requires an HMAC key');
    const digest = createHmac('sha256', key).update(`account-confirmation-rate-limit:${ip}`).digest();
    const result = await this.pool.query(
      `INSERT INTO identity_account_confirmation_rate_limits (ip_digest, window_started_at, attempts)
       VALUES ($1, to_timestamp(floor(extract(epoch FROM clock_timestamp()) / 60) * 60), 1)
       ON CONFLICT (ip_digest, window_started_at) DO UPDATE
         SET attempts = identity_account_confirmation_rate_limits.attempts + 1
         WHERE identity_account_confirmation_rate_limits.attempts < 30
       RETURNING attempts`,
      [digest],
    );
    return result.rowCount === 1;
  }

  async deleteExpired(): Promise<void> {
    if (!this.pool) return;
    await this.pool.query(
      `DELETE FROM identity_account_confirmation_rate_limits
       WHERE window_started_at < to_timestamp(floor(extract(epoch FROM clock_timestamp()) / 60) * 60) - interval '1 minute'`,
    );
  }
}
