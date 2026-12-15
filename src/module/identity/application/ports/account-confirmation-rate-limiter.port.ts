export const ACCOUNT_CONFIRMATION_RATE_LIMITER = Symbol('ACCOUNT_CONFIRMATION_RATE_LIMITER');

export interface IAccountConfirmationRateLimiterPort {
  allow(ip: string): Promise<boolean>;
  deleteExpired(): Promise<void>;
}
