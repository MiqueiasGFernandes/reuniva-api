import type { RegistrationTransaction } from '../repositories/registration-transaction';

export interface ICloseRequestingAccountUseCase {
  execute(
    accountId: string,
    deactivate: (transaction: RegistrationTransaction) => Promise<void>,
  ): Promise<void>;
}
