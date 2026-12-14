import type { RegistrationTransaction } from '../../domain/repositories/registration-transaction';

export const REGISTRATION_DESIGNATION = Symbol('REGISTRATION_DESIGNATION');

export interface IRegistrationDesignationPort {
  hasDesignated(transaction: RegistrationTransaction, accountId: string, organizationId: string): Promise<boolean>;
  // Authorize and persist the designation in the transaction that completes the registration.
  designate(
    transaction: RegistrationTransaction,
    accountId: string,
    organizationId: string,
  ): Promise<boolean>;
}
