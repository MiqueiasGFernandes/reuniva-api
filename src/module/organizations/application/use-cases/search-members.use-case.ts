import { Inject, Injectable } from '@nestjs/common';
import {
  MEMBER_RECORD_REPOSITORY,
  type IMemberRecordRepository,
  type MemberSearchResult,
} from '../../domain/repositories/member-record.repository';
import {
  type ISearchMembersUseCase,
  type SearchMembersCommand,
} from '../../domain/use-cases/search-members.use-case';
import { RosterOperation } from '../../domain/use-cases/roster-access.commands';
import { AuthorizeRosterAccessUseCase } from './authorize-roster-access.use-case';

const pageSize = 25;

@Injectable()
export class SearchMembersUseCase implements ISearchMembersUseCase {
  constructor(
    private readonly authorize: AuthorizeRosterAccessUseCase,
    @Inject(MEMBER_RECORD_REPOSITORY) private readonly members: IMemberRecordRepository,
  ) {}

  execute({ organizationId, authorization, name, page = 1 }: SearchMembersCommand): Promise<MemberSearchResult> {
    return this.authorize.execute(
      { organizationId, authorization, operation: RosterOperation.Write },
      transaction => this.members.search(transaction, organizationId, name, pageSize, (page - 1) * pageSize),
    );
  }
}
