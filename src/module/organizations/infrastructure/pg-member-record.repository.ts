import { Injectable } from '@nestjs/common';
import type { CorrectMemberRecord, IMemberRecordRepository, MemberSearchItem, MemberSearchResult, NewMemberRecord, RosterListResult, RosterOrder } from '../domain/repositories/member-record.repository';
import type { RegistrationTransaction } from '../domain/repositories/registration-transaction';
import { PgTransaction } from './pg-transaction';

@Injectable()
export class PgMemberRecordRepository implements IMemberRecordRepository {
  async registerRosterEntry(
    transaction: RegistrationTransaction,
    organizationId: string,
    memberId: string,
    actorAccountId: string,
    occurredAt: number,
  ): Promise<{ found: boolean; inserted: boolean }> {
    const result = await PgTransaction.clientFor(transaction).query<{ found: boolean; inserted: boolean }>(
      `WITH member AS (
         SELECT organization_id, id FROM member_records WHERE organization_id = $1 AND id = $2
       ), entry AS (
         INSERT INTO roster_entries (organization_id, member_id, entered_by_account_id, entered_at)
         SELECT organization_id, id, $3, $4 FROM member
         ON CONFLICT (organization_id, member_id) WHERE exited_at IS NULL DO NOTHING
         RETURNING id
       )
       SELECT EXISTS (SELECT 1 FROM member) AS found,
              EXISTS (SELECT 1 FROM entry) AS inserted`,
      [organizationId, memberId, actorAccountId, new Date(occurredAt)],
    );
    return result.rows[0];
  }

  async registerRosterExit(
    transaction: RegistrationTransaction,
    organizationId: string,
    memberId: string,
    actorAccountId: string,
    occurredAt: number,
  ): Promise<{ found: boolean; updated: boolean }> {
    const result = await PgTransaction.clientFor(transaction).query<{ found: boolean; updated: boolean }>(
      `WITH member AS (
         SELECT organization_id, id FROM member_records WHERE organization_id = $1 AND id = $2
       ), movement AS (
         UPDATE roster_entries AS entry
         SET exited_by_account_id = $3, exited_at = GREATEST($4::timestamptz, entry.entered_at)
         FROM member
         WHERE entry.organization_id = member.organization_id AND entry.member_id = member.id
           AND entry.exited_at IS NULL
         RETURNING entry.id
       )
       SELECT EXISTS (SELECT 1 FROM member) AS found,
              EXISTS (SELECT 1 FROM movement) AS updated`,
      [organizationId, memberId, actorAccountId, new Date(occurredAt)],
    );
    return result.rows[0];
  }

  async findById(transaction: RegistrationTransaction, organizationId: string, memberId: string): Promise<MemberSearchItem | null> {
    const result = await PgTransaction.clientFor(transaction).query<MemberSearchItem>(
      'SELECT id, name, email, phone FROM member_records WHERE organization_id = $1 AND id = $2',
      [organizationId, memberId],
    );
    return result.rows[0] ?? null;
  }

  async listRoster(
    transaction: RegistrationTransaction,
    organizationId: string,
    limit: number,
    offset: number,
    order: RosterOrder,
  ): Promise<RosterListResult> {
    const direction = order === 'desc' ? 'DESC' : 'ASC';
    const result = await PgTransaction.clientFor(transaction).query<{ items: RosterListResult['items']; total: string }>(
      `WITH matches AS (
         SELECT member.id, member.name, member.email
         FROM roster_entries AS entry
         JOIN member_records AS member
           ON member.organization_id = entry.organization_id AND member.id = entry.member_id
         WHERE entry.organization_id = $1 AND entry.exited_at IS NULL
       ), page AS (
         SELECT id, name, email FROM matches ORDER BY name ${direction}, id LIMIT $2 OFFSET $3
       )
       SELECT (SELECT count(*) FROM matches) AS total,
              COALESCE(jsonb_agg(jsonb_build_object('name', page.name, 'email', page.email) ORDER BY page.name ${direction}, page.id), '[]'::jsonb) AS items
       FROM page`,
      [organizationId, limit, offset],
    );
    const { items, total } = result.rows[0];
    return { items, total: Number(total) };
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

  async correct(
    transaction: RegistrationTransaction,
    { organizationId, memberId, changes, actorAccountId, occurredAt }: CorrectMemberRecord,
  ): Promise<boolean> {
    const result = await PgTransaction.clientFor(transaction).query<{ found: boolean }>(
      `WITH target AS (
         SELECT organization_id, id, name, email, phone
         FROM member_records
         WHERE organization_id = $1 AND id = $2
         FOR UPDATE
       ), corrected AS (
         UPDATE member_records AS member
         SET name = COALESCE($3, target.name),
             email = COALESCE($4, target.email),
             phone = COALESCE($5, target.phone)
         FROM target
         WHERE member.organization_id = target.organization_id AND member.id = target.id
           AND (target.name, target.email, target.phone) IS DISTINCT FROM
               (COALESCE($3, target.name), COALESCE($4, target.email), COALESCE($5, target.phone))
         RETURNING member.organization_id, member.id
       ), audited AS (
         INSERT INTO member_correction_audit (organization_id, member_id, actor_account_id, occurred_at)
         SELECT organization_id, id, $6, $7 FROM corrected
       )
       SELECT EXISTS (SELECT 1 FROM target) AS found`,
      [organizationId, memberId, changes.name, changes.email, changes.phone, actorAccountId, new Date(occurredAt)],
    );
    return result.rows[0].found;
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
