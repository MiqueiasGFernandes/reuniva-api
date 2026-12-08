import { Inject, Injectable } from '@nestjs/common';
import {
  REGISTRATION_REPOSITORY,
  type OrganizationRegistrationRepository,
} from '../ports/organization-registration.repository';
import {
  REGISTRATION_IDENTITY,
  type IRegistrationIdentityPort,
} from '../ports/registration-identity.port';
import type { RegistrationTransaction } from '../ports/registration-transaction';
import type { ICloseRequestingAccountUseCase } from '../../domain/use-cases/close-requesting-account.use-case';

@Injectable()
export class CloseRequestingAccountUseCase implements ICloseRequestingAccountUseCase {
  constructor(
    @Inject(REGISTRATION_REPOSITORY) private readonly repository: OrganizationRegistrationRepository,
    @Inject(REGISTRATION_IDENTITY) private readonly identity: IRegistrationIdentityPort,
  ) {}

  execute(
    accountId: string, deactivate: (transaction: RegistrationTransaction) => Promise<void>,
  ): Promise<void> {
    return this.repository.transaction(async transaction => {
      const isAccountActive = await this.identity.lockAccountAndCheckIfActive(transaction, accountId);
      if (!isAccountActive) return;
      await deactivate(transaction);
      await this.repository.discardAccount(transaction, accountId);
    });
  }
}
