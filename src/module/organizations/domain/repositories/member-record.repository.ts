import type { RegistrationTransaction } from './registration-transaction';

export const MEMBER_RECORD_REPOSITORY = Symbol('MEMBER_RECORD_REPOSITORY');

export interface NewMemberRecord {
  id: string;
  organizationId: string;
  name: string;
  email: string;
  phone: string;
  actorAccountId: string;
  occurredAt: number;
}

export interface IMemberRecordRepository {
  create(transaction: RegistrationTransaction, record: NewMemberRecord): Promise<void>;
}
