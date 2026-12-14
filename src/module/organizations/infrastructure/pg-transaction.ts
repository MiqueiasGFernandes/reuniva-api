import type { PoolClient } from 'pg';
import type { RegistrationTransaction } from '../domain/repositories/registration-transaction';

export class PgTransaction implements RegistrationTransaction {
  readonly transactionId = Symbol();

  constructor(readonly client: PoolClient) {}

  static clientFor(transaction: RegistrationTransaction): PoolClient {
    if (!(transaction instanceof PgTransaction)) throw new Error('Unknown PostgreSQL transaction');
    return transaction.client;
  }
}
