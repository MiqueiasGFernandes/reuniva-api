import {
  APPLICATION_LOGGER,
  type IApplicationLoggerPort,
} from '../../../../application/ports/logger.port';
import { Inject, Injectable } from '@nestjs/common';
import type { OrganizationRegistrationEntity } from '../../domain/entities/organization-registration.entity';
import type { RegistrationTransaction } from '../../domain/repositories/registration-transaction';
import {
  REGISTRATION_REPOSITORY,
  type OrganizationRegistrationRepository,
} from '../../domain/repositories/organization-registration.repository';
import type { IAccessOrganizationRegistrationUseCase } from '../../domain/use-cases/access-organization-registration.use-case';
import { REGISTRATION_CLOCK, type IClockPort } from '../ports/registration-clock.port';
import { REGISTRATION_IDENTITY, type IRegistrationIdentityPort } from '../ports/registration-identity.port';
import { uuidPattern } from '../../domain/constants/uuid-pattern';
import { RegistrationError } from '../../domain/exceptions/registration-error';

@Injectable()
export class AccessOrganizationRegistrationUseCase implements IAccessOrganizationRegistrationUseCase {
  constructor(
    @Inject(APPLICATION_LOGGER) private readonly logger: IApplicationLoggerPort,
    @Inject(REGISTRATION_REPOSITORY) private readonly repository: OrganizationRegistrationRepository,
    @Inject(REGISTRATION_IDENTITY) private readonly identity: IRegistrationIdentityPort,
    @Inject(REGISTRATION_CLOCK) private readonly clock: IClockPort,
  ) {}

  async execute<T>(
    organizationId: string,
    work: (transaction: RegistrationTransaction, registration: OrganizationRegistrationEntity) => Promise<T>,
    authorizationHeader?: string,
  ): Promise<T> {
    const accountId = await this.identity.authenticate(authorizationHeader);
    if (!accountId) throw new RegistrationError('UNAUTHORIZED');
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
    this.logger.verbose({ context: AccessOrganizationRegistrationUseCase.name, event: 'registration_accessed', message: 'Acesso à solicitação de cadastro autorizado e concluído.' });
    return result.value;
  }
}
