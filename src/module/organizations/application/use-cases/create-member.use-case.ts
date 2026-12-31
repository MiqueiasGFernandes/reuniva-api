import { Inject, Injectable } from '@nestjs/common';
import { IDENTIFIER_PORT, type IIdentifierPort } from '../../../identity/application/ports/identifier.port';
import { MEMBER_RECORD_REPOSITORY, type IMemberRecordRepository } from '../../domain/repositories/member-record.repository';
import type { CreateMemberCommand, ICreateMemberUseCase } from '../../domain/use-cases/create-member.use-case';
import { RosterOperation } from '../../domain/use-cases/roster-access.commands';
import { REGISTRATION_CLOCK, type IClockPort } from '../ports/registration-clock.port';
import { AuthorizeRosterAccessUseCase } from './authorize-roster-access.use-case';

@Injectable()
export class CreateMemberUseCase implements ICreateMemberUseCase {
  constructor(
    private readonly authorize: AuthorizeRosterAccessUseCase,
    @Inject(MEMBER_RECORD_REPOSITORY) private readonly members: IMemberRecordRepository,
    @Inject(IDENTIFIER_PORT) private readonly identifiers: IIdentifierPort,
    @Inject(REGISTRATION_CLOCK) private readonly clock: IClockPort,
  ) {}

  execute({ organizationId, authorization, name, email, phone }: CreateMemberCommand): Promise<{ id: string }> {
    return this.authorize.execute(
      { organizationId, authorization, operation: RosterOperation.Write },
      async (transaction, actorAccountId) => {
        const id = this.identifiers.generate<string>();
        await this.members.create(transaction, {
          id,
          organizationId,
          name,
          email,
          phone,
          actorAccountId,
          occurredAt: await this.clock.now(transaction),
        });
        return { id };
      },
    );
  }
}
