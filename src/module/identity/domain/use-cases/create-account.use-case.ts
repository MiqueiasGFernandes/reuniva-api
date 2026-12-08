import type { AccountEntity } from '../entities/account.entity';

export interface ICreateAccountUseCase {
  execute(email: string, password: string): Promise<AccountEntity>;
}
