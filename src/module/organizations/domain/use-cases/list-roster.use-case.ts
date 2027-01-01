import type { RosterListResult, RosterOrder, RosterSortField } from '../repositories/member-record.repository';

export interface ListRosterCommand {
  organizationId: string;
  authorization?: string;
  page?: number;
  pageSize?: number;
  order?: RosterOrder;
  sortBy?: RosterSortField;
}

export interface IListRosterUseCase {
  execute(command: ListRosterCommand): Promise<RosterListResult>;
}
