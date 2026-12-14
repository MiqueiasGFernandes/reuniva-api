import {
  APPLICATION_LOGGER,
  type IApplicationLoggerPort,
} from '../../../../application/ports/logger.port';
import { Inject, Injectable } from '@nestjs/common';
import { AccessOrganizationRegistrationUseCase } from './access-organization-registration.use-case';
import type { IViewOrganizationRegistrationRequestUseCase } from '../../domain/use-cases/view-organization-registration-request.use-case';

@Injectable()
export class ViewOrganizationRegistrationRequestUseCase implements IViewOrganizationRegistrationRequestUseCase {
  constructor(
    private readonly accessRegistration: AccessOrganizationRegistrationUseCase,
    @Inject(APPLICATION_LOGGER) private readonly logger: IApplicationLoggerPort,
  ) {}

  async execute(organizationId: string, authorizationHeader?: string) {
    const registration = await this.accessRegistration.execute(
      organizationId,
      async (_transaction, registration) => registration.publicDetails(),
      authorizationHeader,
    );
    this.logger.debug({ context: ViewOrganizationRegistrationRequestUseCase.name, event: 'registration_viewed', message: 'Solicitação de cadastro consultada.' });
    return registration;
  }
}
