import { Inject, Injectable } from '@nestjs/common';
import type { OrganizationRegistrationEntity } from '../../domain/entities/organization-registration.entity';
import type { RegistrationTransaction } from '../../domain/repositories/registration-transaction';
import {
  REGISTRATION_REPOSITORY,
  type OrganizationRegistrationRepository,
} from '../../domain/repositories/organization-registration.repository';
import { RegistrationError } from '../../domain/exceptions/registration-error';

export interface RegistrationCompletionStrategy {
  execute(
    transaction: RegistrationTransaction,
    registration: OrganizationRegistrationEntity,
  ): true | Promise<RegistrationError>;
}

export const REGISTRATION_COMPLETION_STRATEGIES = Symbol('REGISTRATION_COMPLETION_STRATEGIES');

export type RegistrationCompletionStrategies = Record<
  'true' | 'deadline-reached' | 'expired' | 'completed' | 'designation-rejected',
  RegistrationCompletionStrategy
>;

@Injectable()
export class SuccessfulRegistrationCompletionStrategy implements RegistrationCompletionStrategy {
  execute(): true {
    return true;
  }
}

@Injectable()
export class ExpireRegistrationOnCompletionStrategy implements RegistrationCompletionStrategy {
  constructor(
    @Inject(REGISTRATION_REPOSITORY) private readonly repository: OrganizationRegistrationRepository,
  ) {}

  async execute(
    transaction: RegistrationTransaction,
    registration: OrganizationRegistrationEntity,
  ): Promise<RegistrationError> {
    await this.repository.expire(transaction, registration);
    return new RegistrationError('REGISTRATION_EXPIRED');
  }
}

export class RejectRegistrationCompletionStrategy implements RegistrationCompletionStrategy {
  constructor(private readonly code: RegistrationError['code']) {}

  execute(): never {
    throw new RegistrationError(this.code);
  }
}
