import {
  APPLICATION_LOGGER,
  type IApplicationLoggerPort,
} from '../../../../application/ports/logger.port';
import { Inject, Injectable } from '@nestjs/common';
import {
  REGISTRATION_IDENTITY,
  type IRegistrationIdentityPort,
} from '../ports/registration-identity.port';
import { RegistrationError } from '../../domain/exceptions/registration-error';
import type { IDesignateFirstAdministratorUseCase } from '../../domain/use-cases/designate-first-administrator.use-case';
import { CompleteOrganizationRegistrationUseCase } from './complete-organization-registration.use-case';

@Injectable()
export class DesignateFirstAdministratorUseCase implements IDesignateFirstAdministratorUseCase {
  constructor(
    @Inject(APPLICATION_LOGGER) private readonly logger: IApplicationLoggerPort,
    @Inject(REGISTRATION_IDENTITY) private readonly identity: IRegistrationIdentityPort,
    private readonly complete: CompleteOrganizationRegistrationUseCase,
  ) {}

  async execute(organizationId: string, authorization?: string): Promise<{ organizationId: string; status: 'completed' }> {
    const accountId = await this.identity.authenticate(authorization);
    if (!accountId) throw new RegistrationError('UNAUTHORIZED');
    await this.complete.execute(accountId, organizationId);
    this.logger.debug({ context: DesignateFirstAdministratorUseCase.name, event: 'first_administrator_confirmation_processed', message: 'Confirmação da primeira administração processada.' });
    return { organizationId, status: 'completed' };
  }
}
