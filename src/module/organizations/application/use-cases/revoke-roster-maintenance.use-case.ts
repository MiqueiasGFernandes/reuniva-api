import { RosterAccessEntity } from '../../domain/entities/roster-access.entity';
import { APPLICATION_LOGGER, type IApplicationLoggerPort } from '../../../../application/ports/logger.port';
import { Inject, Injectable } from '@nestjs/common';
import { ROSTER_ACCESS, type IRosterAccessPort } from '../ports/roster-access.port';
import { REGISTRATION_CLOCK, type IClockPort } from '../ports/registration-clock.port';
import { RosterAccessAction, RosterCapability, type ChangeRosterMaintenanceCommand } from '../../domain/use-cases/roster-access.commands';
import type { IRevokeRosterMaintenanceUseCase } from '../../domain/use-cases/roster-maintenance.use-case';
import { RosterAccessError } from '../../domain/exceptions/roster-access.error';
import { AccessRosterAdministrationUseCase } from './access-roster-administration.use-case';

@Injectable()
export class RevokeRosterMaintenanceUseCase implements IRevokeRosterMaintenanceUseCase {
  constructor(
    @Inject(APPLICATION_LOGGER) private readonly logger: IApplicationLoggerPort,
    private readonly administration: AccessRosterAdministrationUseCase,
    @Inject(ROSTER_ACCESS) private readonly access: IRosterAccessPort,
    @Inject(REGISTRATION_CLOCK) private readonly clock: IClockPort,
  ) {}

  async execute(command: ChangeRosterMaintenanceCommand): Promise<void> {
    const result = await this.administration.execute(command, async (transaction, actorAccountId, target) => {
      if (!target) throw new RosterAccessError('notFound');
      const capabilities = await this.access.findCapabilities(transaction, target.id);
      const permission = new RosterAccessEntity(capabilities);
      if (!permission.requiresMaintenanceChange(RosterAccessAction.Revoke)) return { changed: false, audited: true };
      const changed = await this.access.revokeCapability(transaction, target.id, RosterCapability.Maintenance);
      let audited = true;
      if (changed) {
        audited = await this.access.appendAuditEvent(transaction, {
          organizationId: command.organizationId,
          actorAccountId,
          targetAccountId: command.targetAccountId,
          action: RosterAccessAction.Revoke,
          capability: RosterCapability.Maintenance,
          occurredAt: await this.clock.now(transaction),
        });
      }
      return { changed, audited };
    });
    if (!result.audited) this.logger.warn({ context: RevokeRosterMaintenanceUseCase.name,
      event: 'roster_access_audit_failed', message: 'Não foi possível registrar a auditoria de acesso ao rol.',
    });
    if (result.changed) this.logger.log({ context: RevokeRosterMaintenanceUseCase.name,
      event: 'roster_maintenance_revoke',
      message: 'Permissão de manutenção do rol retirada.',
    });
  }
}
