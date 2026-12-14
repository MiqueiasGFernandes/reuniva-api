import {
  APPLICATION_LOGGER,
  type IApplicationLoggerPort,
} from '../../../../application/ports/logger.port';
import { Inject, Injectable } from '@nestjs/common';
import { ROSTER_ACCESS, type IRosterAccessPort } from '../ports/roster-access.port';
import type { ListRosterAccessAuditCommand } from '../../domain/use-cases/roster-access.commands';
import type { IListRosterAccessAuditUseCase } from '../../domain/use-cases/roster-maintenance.use-case';
import { AccessRosterAdministrationUseCase } from './access-roster-administration.use-case';

@Injectable()
export class ListRosterAccessAuditUseCase implements IListRosterAccessAuditUseCase {
  constructor(
    @Inject(APPLICATION_LOGGER) private readonly logger: IApplicationLoggerPort,
    private readonly administration: AccessRosterAdministrationUseCase,
    @Inject(ROSTER_ACCESS) private readonly access: IRosterAccessPort,
  ) {}

  async execute(command: ListRosterAccessAuditCommand) {
    const page = await this.administration.execute(command, transaction =>
      this.access.listAuditEvents(transaction, command.organizationId, command.cursor));
    this.logger.debug({ context: ListRosterAccessAuditUseCase.name, event: 'roster_access_audit_listed', message: 'Página da auditoria de acesso ao rol consultada.' });
    return page;
  }
}
