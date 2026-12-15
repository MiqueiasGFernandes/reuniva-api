import type { RegistrationTransaction } from '../../../organizations/domain/repositories/registration-transaction';
import type { AccountEntity } from '../../domain/entities/account.entity';

export const IDENTITY_ACCOUNT_REPOSITORY = Symbol('IDENTITY_ACCOUNT_REPOSITORY');

export interface IIdentityAccountRepositoryPort {
  createSession(accountId: string, expectedPasswordHash: string, accessToken: string, createdAt: number): Promise<boolean>;
  findActiveAccountIdBySessionToken(accessToken: string): Promise<string | null>;
  revokeSession(accessToken: string): Promise<void>;
  findById(id: string): Promise<AccountEntity | null>;
  findByEmail(email: string): Promise<AccountEntity | null>;
  save(account: AccountEntity): Promise<void>;
  lockAccountAndCheckIfActive(transaction: RegistrationTransaction, accountId: string): Promise<boolean>;
}
