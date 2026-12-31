import type { RegistrationTransaction } from './registration-transaction';

export const MEMBER_RECORD_REPOSITORY = Symbol('MEMBER_RECORD_REPOSITORY');

export interface MemberSearchItem {
  id: string;
  name: string;
  email: string;
  phone: string;
}

export interface NewMemberRecord extends MemberSearchItem {
  organizationId: string;
  actorAccountId: string;
  occurredAt: number;
}

export interface MemberSearchResult {
  items: MemberSearchItem[];
  total: number;
}

export interface IMemberRecordRepository {
  findById(transaction: RegistrationTransaction, organizationId: string, memberId: string): Promise<MemberSearchItem | null>;
  search(
    transaction: RegistrationTransaction,
    organizationId: string,
    name: string,
    limit: number,
    offset: number,
  ): Promise<MemberSearchResult>;
  create(transaction: RegistrationTransaction, record: NewMemberRecord): Promise<void>;
}
