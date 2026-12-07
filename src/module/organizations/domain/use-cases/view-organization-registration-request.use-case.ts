import type { OrganizationRegistrationEntity } from '../entities/organization-registration.entity';

export interface IViewOrganizationRegistrationRequestUseCase {
  execute(
    organizationId: string,
    authorizationHeader?: string,
  ): Promise<ReturnType<OrganizationRegistrationEntity['publicDetails']>>;
}
