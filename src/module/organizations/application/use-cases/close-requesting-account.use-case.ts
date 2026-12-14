import {
  APPLICATION_LOGGER,
  type IApplicationLoggerPort,
} from '../../../../application/ports/logger.port';
import { Inject, Injectable } from '@nestjs/common';
import {
  REGISTRATION_REPOSITORY,
  type OrganizationRegistrationRepository,
} from '../../domain/repositories/organization-registration.repository';
import {
  REGISTRATION_IDENTITY,
  type IRegistrationIdentityPort,
} from '../ports/registration-identity.port';
import type { RegistrationTransaction } from '../../domain/repositories/registration-transaction';
import type { ICloseRequestingAccountUseCase } from '../../domain/use-cases/close-requesting-account.use-case';

@Injectable()
export class CloseRequestingAccountUseCase implements ICloseRequestingAccountUseCase {
  constructor(
    @Inject(APPLICATION_LOGGER) private readonly logger: IApplicationLoggerPort,
    @Inject(REGISTRATION_REPOSITORY) private readonly repository: OrganizationRegistrationRepository,
    @Inject(REGISTRATION_IDENTITY) private readonly identity: IRegistrationIdentityPort,
  ) {}

  async execute(
    accountId: string, deactivate: (transaction: RegistrationTransaction) => Promise<void>,
  ): Promise<void> {
    const closed = await this.repository.transaction(async transaction => {
      const isAccountActive = await this.identity.lockAccountAndCheckIfActive(transaction, accountId);
      if (!isAccountActive) return false;
      await deactivate(transaction);
      await this.repository.discardAccount(transaction, accountId);
      return true;
    });
    if (closed) this.logger.log({ context: CloseRequestingAccountUseCase.name, event: 'requesting_account_closed', message: 'Conta solicitante encerrada e solicitações pendentes descartadas.' });
  }
}
