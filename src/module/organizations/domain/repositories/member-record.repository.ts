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

export type MemberRecordCorrection = Partial<Pick<MemberSearchItem, 'name' | 'email' | 'phone'>>;

export interface CorrectMemberRecord {
  organizationId: string;
  memberId: string;
  changes: MemberRecordCorrection;
  actorAccountId: string;
  occurredAt: number;
}

export const ROSTER_ORDERS = ['asc', 'desc'] as const;
export type RosterOrder = typeof ROSTER_ORDERS[number];

export const ROSTER_SORT_FIELDS = ['name', 'createdAt'] as const;
export type RosterSortField = typeof ROSTER_SORT_FIELDS[number];

export interface RosterListItem {
  name: string;
  email: string;
}

export interface RosterListResult {
  items: RosterListItem[];
  total: number;
}

export interface IMemberRecordRepository {
  listRoster(transaction: RegistrationTransaction, organizationId: string, limit: number, offset: number, order: RosterOrder, sortBy: RosterSortField): Promise<RosterListResult>;
  registerRosterEntry(
    transaction: RegistrationTransaction,
    organizationId: string,
    memberId: string,
    actorAccountId: string,
    occurredAt: number,
  ): Promise<{ found: boolean; inserted: boolean }>;
  registerRosterExit(
    transaction: RegistrationTransaction,
    organizationId: string,
    memberId: string,
    actorAccountId: string,
    occurredAt: number,
  ): Promise<{ found: boolean; updated: boolean }>;
  correct(transaction: RegistrationTransaction, record: CorrectMemberRecord): Promise<boolean>;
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
