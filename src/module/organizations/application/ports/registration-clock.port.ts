import type { RegistrationTransaction } from './registration-transaction';

export const REGISTRATION_CLOCK = Symbol('REGISTRATION_CLOCK');

export interface RegistrationClock {
  now(transaction?: RegistrationTransaction): Date | Promise<Date>;
}
