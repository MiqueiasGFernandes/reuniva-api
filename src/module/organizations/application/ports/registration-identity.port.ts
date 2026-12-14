import type { RegistrationTransaction } from '../../domain/repositories/registration-transaction';

export const REGISTRATION_IDENTITY = Symbol('REGISTRATION_IDENTITY');

export interface IRegistrationIdentityPort {
  authenticate(accessToken?: string): Promise<string | null>;

  createAccount?(transaction: RegistrationTransaction, email: string, passwordHash: string): Promise<string>;

  // Lock and reread the account before locking and rereading any registration.
  lockAccountAndCheckIfActive(transaction: RegistrationTransaction, accountId: string): Promise<boolean>;
}
