import { Inject, Injectable } from '@nestjs/common';
import { createHash } from 'node:crypto';
import type { Pool } from 'pg';
import { PgTransaction } from '../../organizations/infrastructure/pg-transaction';
import { REGISTRATION_POOL } from '../../organizations/infrastructure/registration-pool.token';
import type { RegistrationTransaction } from '../../organizations/domain/repositories/registration-transaction';
import { AccountEntity } from '../domain/entities/account.entity';
import type { IIdentityAccountRepositoryPort } from '../application/ports/identity-account.repository';

@Injectable()
export class PgIdentityAccountRepository implements IIdentityAccountRepositoryPort {
  constructor(@Inject(REGISTRATION_POOL) private readonly pool: Pool | null) {}

  async createSession(accountId: string, expectedPasswordHash: string, accessToken: string, createdAt: number): Promise<boolean> {
    if (!this.pool) throw new Error('Identity database unavailable');
    const client = await this.pool.connect();
    try {
      await client.query('BEGIN');
      const { rows: [account] } = await client.query<{ state: string; password_hash: string }>(
        'SELECT state, password_hash FROM identity_accounts WHERE id = $1 FOR UPDATE', [accountId],
      );
      if (!account || account.state !== 'active' || account.password_hash !== expectedPasswordHash) {
        await client.query('COMMIT');
        return false;
      }
      await client.query(
        `INSERT INTO identity_sessions (id, account_id, token_hash, created_at, expires_at)
         VALUES (gen_random_uuid(), $1, $2, $3, $4)`,
        [accountId, createHash('sha256').update(accessToken).digest(), new Date(createdAt), new Date(createdAt + 24 * 60 * 60 * 1000)],
      );
      await client.query('COMMIT');
      return true;
    } catch (error) {
      await client.query('ROLLBACK');
      throw error;
    } finally {
      client.release();
    }
  }

  async findActiveAccountIdBySessionToken(accessToken: string): Promise<string | null> {
    if (!this.pool) throw new Error('Identity database unavailable');
    const tokenHash = createHash('sha256').update(accessToken).digest();
    const result = await this.pool.query<{ account_id: string }>(
      `SELECT sessions.account_id FROM identity_sessions AS sessions
       JOIN identity_accounts AS accounts ON accounts.id = sessions.account_id
       WHERE sessions.token_hash = $1 AND sessions.revoked_at IS NULL
         AND sessions.expires_at > now() AND accounts.state = 'active'`,
      [tokenHash],
    );
    return result.rows[0]?.account_id ?? null;
  }

  async revokeSession(accessToken: string): Promise<void> {
    if (!this.pool) throw new Error('Identity database unavailable');
    const tokenHash = createHash('sha256').update(accessToken).digest();
    await this.pool.query(
      'UPDATE identity_sessions SET revoked_at = now() WHERE token_hash = $1 AND revoked_at IS NULL',
      [tokenHash],
    );
  }

  async findById(id: string): Promise<AccountEntity | null> {
    if (!this.pool) throw new Error('Identity database unavailable');
    const result = await this.pool.query('SELECT * FROM identity_accounts WHERE id = $1', [id]);
    return result.rows[0] ? this.map(result.rows[0]) : null;
  }

  async findByEmail(email: string): Promise<AccountEntity | null> {
    if (!this.pool) throw new Error('Identity database unavailable');
    const result = await this.pool.query('SELECT * FROM identity_accounts WHERE email = lower(btrim($1))', [email]);
    return result.rows[0] ? this.map(result.rows[0]) : null;
  }

  async save(account: AccountEntity): Promise<void> {
    if (!this.pool) throw new Error('Identity database unavailable');
    await this.pool.query(
      `INSERT INTO identity_accounts (id, email, password_hash, state, created_at, updated_at)
       VALUES ($1, $2, $3, $4, $5, $6)
       ON CONFLICT (id) DO UPDATE SET email = EXCLUDED.email, password_hash = EXCLUDED.password_hash,
         state = EXCLUDED.state, updated_at = EXCLUDED.updated_at`,
      [account.id, account.email, account.passwordHash, account.state, new Date(account.createdAt), new Date(account.updatedAt)],
    );
  }

  async lockAccountAndCheckIfActive(transaction: RegistrationTransaction, accountId: string): Promise<boolean> {
    const client = PgTransaction.clientFor(transaction);
    const result = await client.query<{ state: string }>(
      'SELECT state FROM identity_accounts WHERE id = $1 FOR UPDATE',
      [accountId],
    );
    return result.rows[0]?.state === 'active';
  }

  private map(row: Record<string, string | Date>): AccountEntity {
    return AccountEntity.restore({
      id: row.id as string,
      email: row.email as string,
      passwordHash: row.password_hash as string,
      state: row.state as 'active' | 'closed',
      createdAt: (row.created_at as Date).getTime(),
      updatedAt: (row.updated_at as Date).getTime(),
    });
  }
}
