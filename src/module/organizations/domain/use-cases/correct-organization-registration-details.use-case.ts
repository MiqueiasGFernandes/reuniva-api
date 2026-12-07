import type { OrganizationRegistrationEntity } from '../entities/organization-registration.entity';
import type { CorrectOrganizationRegistrationDetailsCommand } from './organization-registration.commands';

export interface ICorrectOrganizationRegistrationDetailsUseCase {
  execute(
    command: CorrectOrganizationRegistrationDetailsCommand,
  ): Promise<ReturnType<OrganizationRegistrationEntity['publicDetails']>>;
}
