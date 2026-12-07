import { Inject, Injectable } from '@nestjs/common';
import type { OrganizationRegistrationEntity } from '../../domain/entities/organization-registration.entity';
import type { RegistrationTransaction } from '../ports/registration-transaction';
import {
  REGISTRATION_REPOSITORY,
  type OrganizationRegistrationRepository,
} from '../ports/organization-registration.repository';
import type { IAccessOrganizationRegistrationUseCase } from '../ports/access-organization-registration.use-case';
import { REGISTRATION_CLOCK, type RegistrationClock } from '../ports/registration-clock.port';
import { REGISTRATION_IDENTITY, type IRegistrationIdentityPort } from '../ports/registration-identity.port';
import { uuidPattern } from '../../domain/constants/uuid-pattern';
import { AuthenticateRegistrationAccountUseCase } from './authenticate-registration-account.use-case';
import { RegistrationError } from '../../domain/exceptions/registration-error';

@Injectable()
export class AccessOrganizationRegistrationUseCase implements IAccessOrganizationRegistrationUseCase {
  constructor(
    @Inject(REGISTRATION_REPOSITORY) private readonly repository: OrganizationRegistrationRepository,
    @Inject(REGISTRATION_IDENTITY) private readonly identity: IRegistrationIdentityPort,
    private readonly authenticateAccount: AuthenticateRegistrationAccountUseCase,
    @Inject(REGISTRATION_CLOCK) private readonly clock: RegistrationClock,
  ) {}

  async execute<T>(
    organizationId: string,
    work: (transaction: RegistrationTransaction, registration: OrganizationRegistrationEntity) => Promise<T>,
    authorizationHeader?: string,
  ): Promise<T> {
    const accountId = await this.authenticateAccount.execute(authorizationHeader);
    if (!uuidPattern.test(organizationId)) throw new RegistrationError('REGISTRATION_NOT_FOUND');

    const result = await this.repository.transaction(async transaction => {
      const isAccountActive = await this.identity.lockAccountAndCheckIfActive(transaction, accountId);
      if (!isAccountActive) throw new RegistrationError('UNAUTHORIZED');

      const registration = await this.repository.findById(transaction, accountId, organizationId);
      if (!registration) return null;

      const now = await this.clock.now(transaction);
      if (registration.isDueForExpirationAt(now)) {
        await this.repository.expire(transaction, registration);
        return null;
      }

      return { value: await work(transaction, registration) };
    });

    if (!result) throw new RegistrationError('REGISTRATION_NOT_FOUND');
    return result.value;
  }
}
