import type { OrganizationDetails } from '../../domain/value-objects/organization-details';
import type { OrganizationRegistrationEntity } from '../../domain/entities/organization-registration.entity';
import type { RegistrationTransaction } from './registration-transaction';

export const REGISTRATION_REPOSITORY = Symbol('REGISTRATION_REPOSITORY');

export interface OrganizationRegistrationRepository {
  transaction<T>(work: (transaction: RegistrationTransaction) => Promise<T>): Promise<T>;
  withSavepoint<Failure extends string>(
    transaction: RegistrationTransaction,
    work: () => Promise<true | Failure>,
  ): Promise<true | Failure>;
  findById(
    transaction: RegistrationTransaction,
    accountId: string,
    organizationId: string,
  ): Promise<OrganizationRegistrationEntity | null>;
  findByKey(
    transaction: RegistrationTransaction,
    accountId: string,
    idempotencyKey: string,
  ): Promise<OrganizationRegistrationEntity | null>;
  insert(
    transaction: RegistrationTransaction,
    registration: OrganizationRegistrationEntity,
  ): Promise<OrganizationRegistrationEntity | null>;
  replace(
    transaction: RegistrationTransaction,
    registration: OrganizationRegistrationEntity,
    details: OrganizationDetails,
  ): Promise<OrganizationRegistrationEntity>;
  expire(transaction: RegistrationTransaction, registration: OrganizationRegistrationEntity): Promise<void>;
  complete(transaction: RegistrationTransaction, registration: OrganizationRegistrationEntity, now: number): Promise<void>;
  discardAccount(transaction: RegistrationTransaction, accountId: string): Promise<void>;
  due(now: number): AsyncIterable<Pick<OrganizationRegistrationEntity, 'accountId' | 'idempotencyKey'>>;
  nextExpiry(after: number): Promise<number | null>;
}
