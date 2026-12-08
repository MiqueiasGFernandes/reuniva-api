import { randomUUID } from 'node:crypto';
import { REGISTRATION_IDENTITY, type IRegistrationIdentityPort } from '../../organizations/application/ports/registration-identity.port';
import { PgTransaction } from '../../organizations/infrastructure/pg-transaction';
import { IDENTITY_ACCOUNT_REPOSITORY, type IIdentityAccountRepositoryPort } from '../application/ports/identity-account.repository';
import { CreateAccountUseCase } from '../application/use-cases/create-account.use-case';

export const registrationIdentityProvider = {
  provide: REGISTRATION_IDENTITY,
  inject: [IDENTITY_ACCOUNT_REPOSITORY, CreateAccountUseCase],
  useFactory: (accounts: IIdentityAccountRepositoryPort, createAccount: CreateAccountUseCase): IRegistrationIdentityPort => ({
    authenticate: authorizationHeader => {
      const match = /^Bearer ([A-Za-z0-9_-]{43})$/.exec(authorizationHeader ?? '');
      return match ? accounts.findActiveAccountIdBySessionToken(match[1]) : Promise.resolve(null);
    },
    async createAccount(transaction, email, passwordHash) {
      const client = PgTransaction.clientFor(transaction);
      const id = randomUUID();
      await client.query(
        `INSERT INTO identity_accounts (id, email, password_hash, state, created_at, updated_at)
         VALUES ($1, lower(btrim($2)), $3, 'active', now(), now())`,
        [id, email, passwordHash],
      );
      return id;
    },
    async lockAccountAndCheckIfActive(transaction, accountId) {
      const client = PgTransaction.clientFor(transaction);
      const result = await client.query<{ state: string }>(
        'SELECT state FROM identity_accounts WHERE id = $1 FOR UPDATE',
        [accountId],
      );
      return result.rows[0]?.state === 'active';
    },
  }),
};
