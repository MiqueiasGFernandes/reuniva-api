import { Injectable } from '@nestjs/common';
import type { IMemberRecordRepository, MemberSearchItem, MemberSearchResult, NewMemberRecord } from '../domain/repositories/member-record.repository';
import type { RegistrationTransaction } from '../domain/repositories/registration-transaction';
import { PgTransaction } from './pg-transaction';

@Injectable()
export class PgMemberRecordRepository implements IMemberRecordRepository {
  async findById(transaction: RegistrationTransaction, organizationId: string, memberId: string): Promise<MemberSearchItem | null> {
    const result = await PgTransaction.clientFor(transaction).query<MemberSearchItem>(
      'SELECT id, name, email, phone FROM member_records WHERE organization_id = $1 AND id = $2',
      [organizationId, memberId],
    );
    return result.rows[0] ?? null;
  }

  async search(
    transaction: RegistrationTransaction,
    organizationId: string,
    name: string,
    limit: number,
    offset: number,
  ): Promise<MemberSearchResult> {
    const result = await PgTransaction.clientFor(transaction).query<{ items: MemberSearchResult['items']; total: string }>(
      `WITH matches AS (
         SELECT id, name, email, phone
         FROM member_records
         WHERE organization_id = $1 AND strpos(lower(name), lower($2)) > 0
       ), page AS (
         SELECT id, name, email, phone FROM matches ORDER BY name, id LIMIT $3 OFFSET $4
       )
       SELECT (SELECT count(*) FROM matches) AS total,
              COALESCE(jsonb_agg(page ORDER BY page.name, page.id), '[]'::jsonb) AS items
       FROM page`,
      [organizationId, name, limit, offset],
    );
    const { items, total } = result.rows[0];
    return { items, total: Number(total) };
  }

  async create(transaction: RegistrationTransaction, record: NewMemberRecord): Promise<void> {
    const client = PgTransaction.clientFor(transaction);
    await client.query(
      'INSERT INTO member_records (organization_id, id, name, email, phone) VALUES ($1, $2, $3, $4, $5)',
      [record.organizationId, record.id, record.name, record.email, record.phone],
    );
    await client.query(
      'INSERT INTO member_creation_audit (organization_id, member_id, actor_account_id, occurred_at) VALUES ($1, $2, $3, $4)',
      [record.organizationId, record.id, record.actorAccountId, new Date(record.occurredAt)],
    );
  }
}
