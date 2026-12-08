import type { OrganizationRegistrationEntity } from '../entities/organization-registration.entity';
import type { RegistrationTransaction } from '../../application/ports/registration-transaction';

export interface IAccessOrganizationRegistrationUseCase {
  execute<T>(
    organizationId: string,
    work: (transaction: RegistrationTransaction, registration: OrganizationRegistrationEntity) => Promise<T>,
    authorizationHeader?: string,
  ): Promise<T>;
}
