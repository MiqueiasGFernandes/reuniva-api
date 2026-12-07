import { Injectable } from '@nestjs/common';
import { AccessOrganizationRegistrationUseCase } from './access-organization-registration.use-case';
import type { IViewOrganizationRegistrationRequestUseCase } from '../../domain/use-cases/view-organization-registration-request.use-case';

@Injectable()
export class ViewOrganizationRegistrationRequestUseCase implements IViewOrganizationRegistrationRequestUseCase {
  constructor(private readonly accessRegistration: AccessOrganizationRegistrationUseCase) {}

  execute(organizationId: string, authorizationHeader?: string) {
    return this.accessRegistration.execute(
      organizationId,
      async (_transaction, registration) => registration.publicDetails(),
      authorizationHeader,
    );
  }
}
