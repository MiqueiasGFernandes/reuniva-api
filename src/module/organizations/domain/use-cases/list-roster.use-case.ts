import type { RosterListResult } from '../repositories/member-record.repository';

export interface ListRosterCommand {
  organizationId: string;
  authorization?: string;
  page?: number;
  pageSize?: number;
}

export interface IListRosterUseCase {
  execute(command: ListRosterCommand): Promise<RosterListResult>;
}
