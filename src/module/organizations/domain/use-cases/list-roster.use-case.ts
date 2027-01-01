import type { RosterListResult, RosterOrder } from '../repositories/member-record.repository';

export interface ListRosterCommand {
  organizationId: string;
  authorization?: string;
  page?: number;
  pageSize?: number;
  order?: RosterOrder;
}

export interface IListRosterUseCase {
  execute(command: ListRosterCommand): Promise<RosterListResult>;
}
