import {
  APPLICATION_LOGGER,
  type IApplicationLoggerPort,
} from '../../../../application/ports/logger.port';
import { Inject, Injectable } from '@nestjs/common';
import { REGISTRATION_IDENTITY, type IRegistrationIdentityPort } from '../ports/registration-identity.port';
import { ROSTER_ACCESS, type IRosterAccessPort } from '../ports/roster-access.port';
import type { RegistrationTransaction } from '../../domain/repositories/registration-transaction';
import { RosterAccessEntity } from '../../domain/entities/roster-access.entity';
import { RosterAccessError } from '../../domain/exceptions/roster-access.error';
import type { RosterOperation } from '../../domain/use-cases/roster-access.commands';
import type { IAuthorizeRosterAccessUseCase } from '../../domain/use-cases/authorize-roster-access.use-case';

@Injectable()
export class AuthorizeRosterAccessUseCase implements IAuthorizeRosterAccessUseCase {
  constructor(
    @Inject(APPLICATION_LOGGER) private readonly logger: IApplicationLoggerPort,
    @Inject(REGISTRATION_IDENTITY) private readonly identity: IRegistrationIdentityPort,
    @Inject(ROSTER_ACCESS) private readonly access: IRosterAccessPort,
  ) {}

  async execute<T>(
    command: { organizationId: string; authorization?: string; operation: RosterOperation },
    work: (transaction: RegistrationTransaction, accountId: string) => Promise<T>,
  ): Promise<T> {
    const accountId = await this.identity.authenticate(command.authorization);
    if (!accountId) throw new RosterAccessError('unauthorized');
    const result = await this.access.transaction(async transaction => {
      const active = await this.identity.lockAccountAndCheckIfActive(transaction, accountId);
      if (!active) throw new RosterAccessError('unauthorized');
      const membership = await this.access.lockActiveMembership(transaction, command.organizationId, accountId);
      if (!membership) throw new RosterAccessError('notFound');
      const capabilities = await this.access.findCapabilities(transaction, membership.id);
      const permission = new RosterAccessEntity(capabilities);
      if (!permission.allows(command.operation)) throw new RosterAccessError('notFound');
      return work(transaction, accountId);
    });
    this.logger.verbose({ context: AuthorizeRosterAccessUseCase.name, event: 'roster_operation_authorized', message: 'Operação protegida do rol autorizada e concluída.' });
    return result;
  }
}
