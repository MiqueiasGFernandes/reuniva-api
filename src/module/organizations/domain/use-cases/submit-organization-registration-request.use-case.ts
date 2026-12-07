import type { OrganizationRegistrationEntity } from '../entities/organization-registration.entity';
import type { SubmitOrganizationRegistrationCommand } from './organization-registration.commands';

export interface ISubmitOrganizationRegistrationRequestUseCase {
  execute(
    command: SubmitOrganizationRegistrationCommand,
  ): Promise<{
    created: boolean;
    registration: ReturnType<OrganizationRegistrationEntity['publicDetails']>;
  }>;
}
