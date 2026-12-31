import { Injectable } from '@nestjs/common';
import type { IMemberRecordRepository, NewMemberRecord } from '../domain/repositories/member-record.repository';
import type { RegistrationTransaction } from '../domain/repositories/registration-transaction';
import { PgTransaction } from './pg-transaction';

@Injectable()
export class PgMemberRecordRepository implements IMemberRecordRepository {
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
