import { Inject, Injectable, Logger } from '@nestjs/common';
import { requestContext } from '../../../observability';
import { REGISTRATION_POOL } from './registration-pool.token';
import type { Pool, PoolClient, QueryResult } from 'pg';
import type { OrganizationRegistrationRepository } from '../application/ports/organization-registration.repository';
import type { RegistrationTransaction } from '../application/ports/registration-transaction';
import type { OrganizationDetails } from '../domain/value-objects/organization-details';
import type { OrganizationRegistrationEntity } from '../domain/entities/organization-registration.entity';
import {
  PgOrganizationRegistrationMapper,
  type RegistrationRow,
} from './mappers/pg-organization-registration.mapper';

export class PgRegistrationTransaction implements RegistrationTransaction {
  readonly transactionId = Symbol();
  constructor(readonly client: PoolClient) {}

  static clientFor(transaction: RegistrationTransaction): PoolClient {
    if (!(transaction instanceof PgRegistrationTransaction)) throw new Error('Unknown registration transaction');
    return transaction.client;
  }
}

@Injectable()
export class PgOrganizationRegistrationRepository implements OrganizationRegistrationRepository {
  private readonly logger = new Logger(PgOrganizationRegistrationRepository.name);
  constructor(
    @Inject(REGISTRATION_POOL) private readonly pool: Pool | null,
    private readonly registrationMapper: PgOrganizationRegistrationMapper,
  ) {}

  async transaction<T>(work: (transaction: RegistrationTransaction) => Promise<T>): Promise<T> {
    if (!this.pool) throw new Error('Registration database unavailable');
    const startedAt = performance.now();
    const client = await this.pool.connect();
    try {
      await client.query('BEGIN');
      const result = await work(new PgRegistrationTransaction(client));
      await client.query('COMMIT');
      client.release();
      return result;
    } catch (error) {
      try {
        await client.query('ROLLBACK');
      } catch {
        client.release(true);
        throw error;
      }
      client.release();
      throw error;
    } finally {
      this.logger.debug({ event: 'registration_database_transaction', message: 'Transação de cadastro no PostgreSQL encerrada.', durationMs: performance.now() - startedAt, requestId: requestContext.getStore() ?? null });
    }
  }

  async withSavepoint<Failure extends string>(
    transaction: RegistrationTransaction,
    work: () => Promise<true | Failure>,
  ): Promise<true | Failure> {
    const client = PgRegistrationTransaction.clientFor(transaction);
    await client.query('SAVEPOINT registration_designation');
    const applied = await work();
    if (applied !== true) await client.query('ROLLBACK TO SAVEPOINT registration_designation');
    await client.query('RELEASE SAVEPOINT registration_designation');
    return applied;
  }

  async findById(transaction: RegistrationTransaction, accountId: string, id: string) {
    const result = await PgRegistrationTransaction.clientFor(transaction).query<RegistrationRow>(
      `SELECT * FROM organization_registrations
       WHERE requester_account_id = $1 AND organization_id = $2 FOR UPDATE`, [accountId, id],
    );
    return result.rows[0] ? this.registrationMapper.toDomain(result.rows[0]) : null;
  }

  async findByKey(transaction: RegistrationTransaction, accountId: string, key: string) {
    const result = await PgRegistrationTransaction.clientFor(transaction).query<RegistrationRow>(
      `SELECT * FROM organization_registrations
       WHERE requester_account_id = $1 AND idempotency_key = $2 FOR UPDATE`, [accountId, key],
    );
    return result.rows[0] ? this.registrationMapper.toDomain(result.rows[0]) : null;
  }

  async insert(
    transaction: RegistrationTransaction,
    registration: OrganizationRegistrationEntity,
  ) {
    const result = await PgRegistrationTransaction.clientFor(transaction).query<RegistrationRow>(
      `INSERT INTO organization_registrations (
        requester_account_id, idempotency_key, organization_id, state, identified_at,
        expires_at, accepted_terms, original_request_mac, original_request_mac_key_version,
        name, municipality, state_code, email, phone
      ) VALUES ($1, $2, $3, 'pending', $4, $5, true, $6, $7, $8, $9, $10, $11, $12)
      ON CONFLICT (requester_account_id, idempotency_key) DO NOTHING RETURNING *`,
      this.registrationMapper.toPersistence(registration),
    );
    return result.rows[0] ? this.registrationMapper.toDomain(result.rows[0]) : null;
  }

  async replace(transaction: RegistrationTransaction, row: OrganizationRegistrationEntity, details: OrganizationDetails) {
    const result = await PgRegistrationTransaction.clientFor(transaction).query<RegistrationRow>(
      `UPDATE organization_registrations
       SET name = $3, municipality = $4, state_code = $5, email = $6, phone = $7
       WHERE requester_account_id = $1 AND idempotency_key = $2 RETURNING *`,
      [row.accountId, row.idempotencyKey, details.name, details.municipality,
        details.stateCode, details.email, details.phone],
    );
    return this.registrationMapper.toDomain(result.rows[0]);
  }

  async expire(transaction: RegistrationTransaction, row: OrganizationRegistrationEntity): Promise<void> {
    await PgRegistrationTransaction.clientFor(transaction).query(
      `UPDATE organization_registrations SET state = 'expired',
       organization_id = NULL, identified_at = NULL, expires_at = NULL, completed_at = NULL,
       accepted_terms = NULL, original_request_mac = NULL, original_request_mac_key_version = NULL,
       name = NULL, municipality = NULL, state_code = NULL, email = NULL, phone = NULL
       WHERE requester_account_id = $1 AND idempotency_key = $2`,
      [row.accountId, row.idempotencyKey],
    );
  }

  async complete(transaction: RegistrationTransaction, row: OrganizationRegistrationEntity, now: Date): Promise<void> {
    await PgRegistrationTransaction.clientFor(transaction).query(
      `UPDATE organization_registrations SET state = 'completed', completed_at = $3
       WHERE requester_account_id = $1 AND idempotency_key = $2`,
      [row.accountId, row.idempotencyKey, now],
    );
  }

  async discardAccount(transaction: RegistrationTransaction, accountId: string): Promise<void> {
    await PgRegistrationTransaction.clientFor(transaction).query(
      "DELETE FROM organization_registrations WHERE requester_account_id = $1 AND state IN ('pending', 'expired')",
      [accountId],
    );
  }

  async *due(now: Date) {
    if (!this.pool) throw new Error('Registration database unavailable');
    type Candidate = Pick<RegistrationRow, 'requester_account_id' | 'idempotency_key'> & { deadline: string };
    const batchSize = 100;
    let after: Candidate | null = null;
    do {
      const cursor = after ? [after.deadline, after.requester_account_id, after.idempotency_key] : [];
      const result: QueryResult<Candidate> = await this.pool.query<Candidate>(
        `SELECT requester_account_id, idempotency_key, expires_at::text AS deadline
         FROM organization_registrations
         WHERE state = 'pending' AND expires_at <= $1
         ${after ? 'AND (expires_at, requester_account_id, idempotency_key) > ($3, $4, $5)' : ''}
         ORDER BY expires_at, requester_account_id, idempotency_key LIMIT $2`,
        [now, batchSize, ...cursor],
      );
      for (const candidate of result.rows) {
        yield { accountId: candidate.requester_account_id, idempotencyKey: candidate.idempotency_key };
      }
      after = result.rows.length === batchSize ? (result.rows.at(-1) ?? null) : null;
    } while (after);
  }

  async nextExpiry(after: Date): Promise<Date | null> {
    if (!this.pool) throw new Error('Registration database unavailable');
    const result = await this.pool.query<{ deadline: Date | null }>(
      "SELECT min(expires_at) AS deadline FROM organization_registrations WHERE state = 'pending' AND expires_at > $1",
      [after],
    );
    return result.rows[0].deadline;
  }
}
