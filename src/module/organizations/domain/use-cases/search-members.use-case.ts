import type { MemberSearchResult } from '../repositories/member-record.repository';

export interface SearchMembersCommand {
  organizationId: string;
  authorization?: string;
  name: string;
  page?: number;
  pageSize?: number;
}

export interface ISearchMembersUseCase {
  execute(command: SearchMembersCommand): Promise<MemberSearchResult>;
}
