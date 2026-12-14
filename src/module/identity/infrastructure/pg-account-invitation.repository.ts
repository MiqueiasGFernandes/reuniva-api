import { Inject, Injectable } from '@nestjs/common';
import { createHash } from 'node:crypto';
import type { Pool, PoolClient } from 'pg';
import { REGISTRATION_POOL } from '../../organizations/infrastructure/registration-pool.token';
import type { IAccountInvitationRepository, InvitationReservation } from '../application/ports/account-invitation.repository';
import type { AccountEntity } from '../domain/entities/account.entity';

@Injectable()
export class PgAccountInvitationRepository implements IAccountInvitationRepository {
  constructor(@Inject(REGISTRATION_POOL) private readonly pool: Pool | null) {}

  async reserve(email: string, token: string): Promise<InvitationReservation> {
    return this.transaction(async client => {
      await this.lockEmail(client, email);
      await client.query(
        `UPDATE identity_account_invitations SET invalidated_at = reserved_until
         WHERE email = $1 AND published_at IS NULL AND invalidated_at IS NULL
           AND reserved_until <= clock_timestamp()`,
        [email],
      );
      const { rows: [{ id }] } = await client.query<{ id: string }>(
        `INSERT INTO identity_account_invitations
           (email, token_hash, created_at, expires_at, reserved_until)
         SELECT $1, $2, issued_at, issued_at + interval '24 hours', issued_at + interval '60 seconds'
         FROM (SELECT clock_timestamp() AS issued_at) AS issuance
         RETURNING id`,
        [email, createHash('sha256').update(token).digest()],
      );
      return { id, email };
    });
  }

  async publish({ id, email }: InvitationReservation): Promise<boolean> {
    return this.transaction(async client => {
      await this.lockEmail(client, email);
      const { rows: [candidate] } = await client.query<{
        published_at: Date | null; can_publish: boolean; has_account: boolean;
      }>(
        `SELECT published_at, invalidated_at IS NULL AND reserved_until > clock_timestamp()
             AND expires_at > clock_timestamp() AS can_publish,
           EXISTS (SELECT 1 FROM identity_accounts WHERE lower(email) = $2) AS has_account
         FROM identity_account_invitations WHERE id = $1 AND email = $2 FOR UPDATE`,
        [id, email],
      );
      if (!candidate) return false;
      if (candidate.published_at) return true;
      if (!candidate.can_publish) return false;
      if (candidate.has_account) {
        await this.invalidateReservation(client, { id, email });
        return false;
      }

      const { rows: [publication] } = await client.query<{ published_at: Date }>(
        `UPDATE identity_account_invitations SET published_at = clock_timestamp()
         WHERE id = $1 AND reserved_until > clock_timestamp()
         RETURNING published_at`,
        [id],
      );
      if (!publication) return false;
      await client.query(
        `UPDATE identity_account_invitations SET invalidated_at = $3
         WHERE email = $1 AND id <> $2 AND published_at IS NOT NULL
           AND consumed_at IS NULL AND invalidated_at IS NULL AND expires_at > $3`,
        [email, id, publication.published_at],
      );
      return true;
    });
  }

  async reject(reservation: InvitationReservation): Promise<void> {
    await this.transaction(async client => {
      await this.lockEmail(client, reservation.email);
      await this.invalidateReservation(client, reservation);
    });
  }

  private async invalidateReservation(client: PoolClient, { id, email }: InvitationReservation): Promise<void> {
    await client.query(
      `UPDATE identity_account_invitations SET invalidated_at = least(clock_timestamp(), reserved_until)
       WHERE id = $1 AND email = $2 AND published_at IS NULL AND invalidated_at IS NULL`,
      [id, email],
    );
  }

  private async lockEmail(client: PoolClient, email: string): Promise<void> {
    await client.query('SELECT pg_advisory_xact_lock(hashtextextended($1, 806))', [email]);
  }

  async confirm(token: string, create: (email: string) => Promise<AccountEntity>): Promise<boolean> {
    return this.transaction(async client => {
      const hash = createHash('sha256').update(token).digest();
      const { rows: [owner] } = await client.query<{ email: string }>(
        'SELECT email FROM identity_account_invitations WHERE token_hash = $1', [hash],
      );
      if (!owner) return false;
      await this.lockEmail(client, owner.email);
      const { rows: [invite] } = await client.query<{
        id: string; email: string; consumed_at: Date | null; invalidated_at: Date | null; expires_at: Date;
      }>(
        `SELECT id, email, consumed_at, invalidated_at, expires_at
         FROM identity_account_invitations WHERE token_hash = $1 AND published_at IS NOT NULL FOR UPDATE`,
        [hash],
      );
      if (!invite || invite.invalidated_at) return false;

      const { rows: [{ confirmed_at }] } = await client.query<{ confirmed_at: Date }>(
        'SELECT clock_timestamp() AS confirmed_at',
      );
      if (invite.consumed_at) {
        return confirmed_at.getTime() - invite.consumed_at.getTime() < 7 * 24 * 60 * 60 * 1000;
      }
      if (invite.expires_at <= confirmed_at) return false;

      const account = await create(invite.email);
      const inserted = await client.query(
        `INSERT INTO identity_accounts (id, email, password_hash, state, created_at, updated_at)
         VALUES ($1, $2, $3, $4, $5, $5)
         ON CONFLICT (lower(email)) DO NOTHING`,
        [account.id, account.email, account.passwordHash, account.state, new Date(account.createdAt)],
      );
      if (!inserted.rowCount) return false;
      await client.query(
        'UPDATE identity_account_invitations SET consumed_at = $2, account_id = $3 WHERE id = $1',
        [invite.id, confirmed_at, account.id],
      );
      return true;
    });
  }

  async deletePastRetention(): Promise<void> {
    await this.pool?.query(
      `DELETE FROM identity_account_invitations
       WHERE coalesce(consumed_at, invalidated_at, CASE WHEN published_at IS NULL THEN reserved_until END, expires_at) <= now() - interval '168 hours'`,
    );
  }

  private async transaction<T>(work: (client: PoolClient) => Promise<T>): Promise<T> {
    if (!this.pool) throw new Error('Identity database unavailable');
    const client = await this.pool.connect();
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
