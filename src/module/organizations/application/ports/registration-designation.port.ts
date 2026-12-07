import type { RegistrationTransaction } from './registration-transaction';

export const REGISTRATION_DESIGNATION = Symbol('REGISTRATION_DESIGNATION');

export interface RegistrationDesignation {
  // Authorize and persist the designation in the transaction that completes the registration.
  designate(
    transaction: RegistrationTransaction,
    accountId: string,
    organizationId: string,
  ): Promise<boolean>;
}
