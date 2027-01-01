import { APPLICATION_LOGGER, type IApplicationLoggerPort } from '../../../../application/ports/logger.port';
import { Inject, Injectable } from '@nestjs/common';
import { RosterAccessError } from '../../domain/exceptions/roster-access.error';
import { MEMBER_RECORD_REPOSITORY, type IMemberRecordRepository } from '../../domain/repositories/member-record.repository';
import type { IRegisterRosterExitUseCase, RegisterRosterExitCommand } from '../../domain/use-cases/register-roster-exit.use-case';
import { RosterOperation } from '../../domain/use-cases/roster-access.commands';
import { REGISTRATION_CLOCK, type IClockPort } from '../ports/registration-clock.port';
import { AuthorizeRosterAccessUseCase } from './authorize-roster-access.use-case';

@Injectable()
export class RegisterRosterExitUseCase implements IRegisterRosterExitUseCase {
  constructor(
    @Inject(APPLICATION_LOGGER) private readonly logger: IApplicationLoggerPort,
    private readonly authorize: AuthorizeRosterAccessUseCase,
    @Inject(MEMBER_RECORD_REPOSITORY) private readonly members: IMemberRecordRepository,
    @Inject(REGISTRATION_CLOCK) private readonly clock: IClockPort,
  ) {}

  async execute({ organizationId, memberId, authorization }: RegisterRosterExitCommand): Promise<void> {
    const updated = await this.authorize.execute(
      { organizationId, authorization, operation: RosterOperation.Write },
      async (transaction, actorAccountId) => {
        const result = await this.members.registerRosterExit(
          transaction, organizationId, memberId, actorAccountId, await this.clock.now(transaction),
        );
        if (!result.found) throw new RosterAccessError('notFound');
        return result.updated;
      },
    );
    if (updated) {
      this.logger.log({
        context: RegisterRosterExitUseCase.name,
        event: 'roster_exit_registered',
        message: 'Saída do rol registrada.',
      });
    }
  }
}
