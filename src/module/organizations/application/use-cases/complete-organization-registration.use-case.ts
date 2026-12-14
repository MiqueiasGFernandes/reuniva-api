import { Inject, Injectable } from '@nestjs/common';
import {
  REGISTRATION_REPOSITORY,
  type OrganizationRegistrationRepository,
} from '../../domain/repositories/organization-registration.repository';
import {
  REGISTRATION_IDENTITY,
  type IRegistrationIdentityPort,
} from '../ports/registration-identity.port';
import {
  REGISTRATION_DESIGNATION,
  type IRegistrationDesignationPort,
} from '../ports/registration-designation.port';
import {
  REGISTRATION_CLOCK,
  type IClockPort,
} from '../ports/registration-clock.port';
import { RegistrationError } from '../../domain/exceptions/registration-error';
import type { RegistrationTransaction } from '../../domain/repositories/registration-transaction';
import {
  RegistrationState,
  RegistrationCompletionStatus,
  type OrganizationRegistrationEntity,
} from '../../domain/entities/organization-registration.entity';
import type { ICompleteOrganizationRegistrationUseCase } from '../../domain/use-cases/complete-organization-registration.use-case';
import { APPLICATION_LOGGER, type IApplicationLoggerPort } from '../../../../application/ports/logger.port';
import {
  REGISTRATION_COMPLETION_STRATEGIES,
  type RegistrationCompletionStrategies,
} from './registration-completion.strategy';

@Injectable()
export class CompleteOrganizationRegistrationUseCase implements ICompleteOrganizationRegistrationUseCase {
  constructor(
    @Inject(REGISTRATION_REPOSITORY) private readonly repository: OrganizationRegistrationRepository,
    @Inject(REGISTRATION_IDENTITY) private readonly identity: IRegistrationIdentityPort,
    @Inject(REGISTRATION_DESIGNATION) private readonly designation: IRegistrationDesignationPort,
    @Inject(REGISTRATION_CLOCK) private readonly clock: IClockPort,
    @Inject(REGISTRATION_COMPLETION_STRATEGIES)
    private readonly completionStrategies: RegistrationCompletionStrategies,
    @Inject(APPLICATION_LOGGER) private readonly logger: IApplicationLoggerPort,
  ) {}

  async execute(accountId: string, organizationId: string): Promise<boolean> {
    const completionResult = await this.repository.transaction(async transaction => {
      const registration = await this.findRequestingAccountRegistration(transaction, accountId, organizationId);
      const now = await this.clock.now(transaction);
      const status = registration.completionStatusAt(now);
      if (status === RegistrationState.Completed) {
        const wasDesignated = await this.designation.hasDesignated(transaction, accountId, organizationId);
        if (wasDesignated) return true;
      }
      const outcome = status === RegistrationCompletionStatus.Eligible
        ? await this.designateFirstAdministrator(transaction, registration, organizationId)
        : status;

      const outcomeKey = `${outcome}` as const;
      const checkedOutcomeKey: Exclude<typeof outcomeKey, keyof RegistrationCompletionStrategies> extends never
        ? typeof outcomeKey
        : never = outcomeKey;
      const strategy = this.completionStrategies[checkedOutcomeKey];
      return strategy.execute(transaction, registration);
    });

    if (completionResult === true) {
      this.logger.log({ context: CompleteOrganizationRegistrationUseCase.name, event: 'registration_completed', message: 'Cadastro da organização concluído.' });
      return true;
    }
    throw completionResult;
  }

  private async findRequestingAccountRegistration(
    transaction: RegistrationTransaction,
    accountId: string,
    organizationId: string,
  ) {
    const isAccountActive = await this.identity.lockAccountAndCheckIfActive(transaction, accountId);
    if (!isAccountActive) throw new RegistrationError('UNAUTHORIZED');

    const registration = await this.repository.findById(transaction, accountId, organizationId);
    if (!registration) throw new RegistrationError('REGISTRATION_NOT_FOUND');
    return registration;
  }

  private async designateFirstAdministrator(
    transaction: RegistrationTransaction,
    registration: OrganizationRegistrationEntity,
    organizationId: string,
  ) {
    return this.repository.withSavepoint(transaction, async () => {
      const firstAdministratorWasDesignated = await this.designation.designate(transaction, registration.accountId, organizationId);
      const completedAt = await this.clock.now(transaction);
      const decision = registration.completionAfterDesignation(completedAt, firstAdministratorWasDesignated);
      if (decision !== RegistrationCompletionStatus.Approved) return decision;

      await this.repository.complete(transaction, registration, completedAt);
      return true;
    });
  }
}
