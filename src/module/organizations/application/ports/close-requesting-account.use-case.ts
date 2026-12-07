import type { RegistrationTransaction } from './registration-transaction';

export interface ICloseRequestingAccountUseCase {
  execute(
    accountId: string,
    deactivate: (transaction: RegistrationTransaction) => Promise<void>,
  ): Promise<void>;
}
