import {
  APPLICATION_LOGGER,
  type IApplicationLoggerPort,
} from '../../../../application/ports/logger.port';
import { Inject, Injectable } from '@nestjs/common';
import {
  FIRST_ADMINISTRATOR_REPOSITORY,
  type IFirstAdministratorRepository,
} from '../../domain/repositories/first-administrator.repository';
import type { IViewFirstAdministratorAuditUseCase } from '../../domain/use-cases/view-first-administrator-audit.use-case';
import { RosterAccessError } from '../../domain/exceptions/roster-access.error';
import { AccessRosterAdministrationUseCase } from './access-roster-administration.use-case';

@Injectable()
export class ViewFirstAdministratorAuditUseCase implements IViewFirstAdministratorAuditUseCase {
  constructor(
    @Inject(APPLICATION_LOGGER) private readonly logger: IApplicationLoggerPort,
    private readonly administration: AccessRosterAdministrationUseCase,
    @Inject(FIRST_ADMINISTRATOR_REPOSITORY) private readonly history: IFirstAdministratorRepository,
  ) {}

  async execute(command: { organizationId: string; authorization?: string }) {
    const event = await this.administration.execute(command, async transaction => {
      const event = await this.history.find(transaction, command.organizationId);
      if (event === null) throw new RosterAccessError('notFound');
      return event;
    });
    this.logger.debug({ context: ViewFirstAdministratorAuditUseCase.name, event: 'first_administrator_audit_viewed', message: 'Auditoria da primeira administração consultada.' });
    return event;
  }
}
