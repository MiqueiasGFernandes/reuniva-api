import type { RegistrationTransaction } from './registration-transaction';

export const REGISTRATION_CLOCK = Symbol('REGISTRATION_CLOCK');

export interface IClockPort {
  now(transaction?: RegistrationTransaction): number | Promise<number>;
}
