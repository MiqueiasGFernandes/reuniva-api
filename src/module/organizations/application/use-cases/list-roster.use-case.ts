import { Inject, Injectable } from '@nestjs/common';
import {
  DEFAULT_MEMBER_SEARCH_PAGE_SIZE,
  MIN_MEMBER_SEARCH_PAGE,
} from '../../domain/constants/member-search-pagination';
import {
  MEMBER_RECORD_REPOSITORY,
  type IMemberRecordRepository,
  type RosterListResult,
} from '../../domain/repositories/member-record.repository';
import {
  type IListRosterUseCase,
  type ListRosterCommand,
} from '../../domain/use-cases/list-roster.use-case';
import { RosterOperation } from '../../domain/use-cases/roster-access.commands';
import { AuthorizeRosterAccessUseCase } from './authorize-roster-access.use-case';

@Injectable()
export class ListRosterUseCase implements IListRosterUseCase {
  constructor(
    private readonly authorize: AuthorizeRosterAccessUseCase,
    @Inject(MEMBER_RECORD_REPOSITORY) private readonly members: IMemberRecordRepository,
  ) {}

  execute({
    organizationId,
    authorization,
    page = MIN_MEMBER_SEARCH_PAGE,
    pageSize = DEFAULT_MEMBER_SEARCH_PAGE_SIZE,
    order = 'desc',
    sortBy = 'createdAt',
  }: ListRosterCommand): Promise<RosterListResult> {
    return this.authorize.execute(
      { organizationId, authorization, operation: RosterOperation.Read },
      transaction => this.members.listRoster(transaction, organizationId, pageSize, (page - MIN_MEMBER_SEARCH_PAGE) * pageSize, order, sortBy),
    );
  }
}
