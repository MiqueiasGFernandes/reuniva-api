import {
  APPLICATION_LOGGER,
  type IApplicationLoggerPort,
} from '../../../../application/ports/logger.port';
import type { IAccessRosterAdministrationUseCase } from '../../domain/use-cases/roster-maintenance.use-case';
import { Inject, Injectable } from '@nestjs/common';
import { REGISTRATION_IDENTITY, type IRegistrationIdentityPort } from '../ports/registration-identity.port';
import { ROSTER_ACCESS, type IRosterAccessPort, type RosterMembership } from '../ports/roster-access.port';
import type { RegistrationTransaction } from '../../domain/repositories/registration-transaction';
import { RosterAccessError } from '../../domain/exceptions/roster-access.error';
import type { ChangeRosterMaintenanceCommand } from '../../domain/use-cases/roster-access.commands';

@Injectable()
export class AccessRosterAdministrationUseCase implements IAccessRosterAdministrationUseCase {
  constructor(
    @Inject(APPLICATION_LOGGER) private readonly logger: IApplicationLoggerPort,
    @Inject(REGISTRATION_IDENTITY) private readonly identity: IRegistrationIdentityPort,
    @Inject(ROSTER_ACCESS) private readonly access: IRosterAccessPort,
  ) {}

  async execute<T>(
    command: Omit<ChangeRosterMaintenanceCommand, 'targetAccountId'> & { targetAccountId?: string },
    work: (transaction: RegistrationTransaction, actorAccountId: string, target: RosterMembership | null) => Promise<T>,
  ): Promise<T> {
    const actorAccountId = await this.identity.authenticate(command.authorization);
    if (!actorAccountId) throw new RosterAccessError('unauthorized');
    if (command.targetAccountId === actorAccountId) throw new RosterAccessError('notFound');
    const result = await this.access.transaction(async transaction => {
      const accountIds = [...new Set([actorAccountId, command.targetAccountId ?? actorAccountId])].sort();
      const memberships = new Map<string, RosterMembership>();
      // Match identity's account-before-membership locking, with deterministic order for two accounts.
      for (const accountId of accountIds) {
        const active = await this.identity.lockAccountAndCheckIfActive(transaction, accountId);
        if (!active) throw new RosterAccessError(accountId === actorAccountId ? 'unauthorized' : 'notFound');
      }
      for (const accountId of accountIds) {
        const membership = await this.access.lockActiveMembership(transaction, command.organizationId, accountId);
        if (membership) memberships.set(accountId, membership);
      }
      const actor = memberships.get(actorAccountId);
      const target = command.targetAccountId ? memberships.get(command.targetAccountId) ?? null : null;
      if (!actor?.isAdministrator || (command.targetAccountId && !target)) throw new RosterAccessError('notFound');
      return work(transaction, actorAccountId, target);
    });
    this.logger.verbose({ context: AccessRosterAdministrationUseCase.name, event: 'roster_administration_authorized', message: 'Operação administrativa do rol autorizada e concluída.' });
    return result;
  }
}
