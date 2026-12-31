import { Inject, Injectable } from '@nestjs/common';
import { RosterAccessError } from '../../domain/exceptions/roster-access.error';
import { MEMBER_RECORD_REPOSITORY, type IMemberRecordRepository } from '../../domain/repositories/member-record.repository';
import { RosterOperation } from '../../domain/use-cases/roster-access.commands';
import { REGISTRATION_CLOCK, type IClockPort } from '../ports/registration-clock.port';
import { AuthorizeRosterAccessUseCase } from './authorize-roster-access.use-case';

interface RegisterRosterEntryCommand {
  organizationId: string;
  memberId: string;
  authorization?: string;
}

@Injectable()
export class RegisterRosterEntryUseCase {
  constructor(
    private readonly authorize: AuthorizeRosterAccessUseCase,
    @Inject(MEMBER_RECORD_REPOSITORY) private readonly members: IMemberRecordRepository,
    @Inject(REGISTRATION_CLOCK) private readonly clock: IClockPort,
  ) {}

  execute({ organizationId, memberId, authorization }: RegisterRosterEntryCommand): Promise<void> {
    return this.authorize.execute(
      { organizationId, authorization, operation: RosterOperation.Write },
      async (transaction, actorAccountId) => {
        const found = await this.members.registerRosterEntry(
          transaction, organizationId, memberId, actorAccountId, await this.clock.now(transaction),
        );
        if (!found) throw new RosterAccessError('notFound');
      },
    );
  }
}
