import type { FirstAdministratorAudit } from '../use-cases/view-first-administrator-audit.use-case';
import type { RegistrationTransaction } from './registration-transaction';

export const FIRST_ADMINISTRATOR_REPOSITORY = Symbol('FIRST_ADMINISTRATOR_REPOSITORY');

export interface IFirstAdministratorRepository {
  find(transaction: RegistrationTransaction, organizationId: string): Promise<FirstAdministratorAudit | null>;
}
