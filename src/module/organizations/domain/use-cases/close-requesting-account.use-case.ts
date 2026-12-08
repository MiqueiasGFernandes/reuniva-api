import type { RegistrationTransaction } from '../../application/ports/registration-transaction';

export interface ICloseRequestingAccountUseCase {
  execute(
    accountId: string,
    deactivate: (transaction: RegistrationTransaction) => Promise<void>,
  ): Promise<void>;
}
