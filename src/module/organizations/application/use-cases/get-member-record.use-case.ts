import { Inject, Injectable } from '@nestjs/common';
import { RosterAccessError } from '../../domain/exceptions/roster-access.error';
import {
  MEMBER_RECORD_REPOSITORY,
  type IMemberRecordRepository,
  type MemberSearchItem,
} from '../../domain/repositories/member-record.repository';
import type {
  GetMemberRecordCommand,
  IGetMemberRecordUseCase,
} from '../../domain/use-cases/get-member-record.use-case';
import { RosterOperation } from '../../domain/use-cases/roster-access.commands';
import { AuthorizeRosterAccessUseCase } from './authorize-roster-access.use-case';

@Injectable()
export class GetMemberRecordUseCase implements IGetMemberRecordUseCase {
  constructor(
    private readonly authorize: AuthorizeRosterAccessUseCase,
    @Inject(MEMBER_RECORD_REPOSITORY) private readonly members: IMemberRecordRepository,
  ) {}

  execute({ organizationId, memberId, authorization }: GetMemberRecordCommand): Promise<MemberSearchItem> {
    return this.authorize.execute(
      { organizationId, authorization, operation: RosterOperation.Write },
      async transaction => {
        const member = await this.members.findById(transaction, organizationId, memberId);
        if (!member) throw new RosterAccessError('notFound');
        return member;
      },
    );
  }
}
