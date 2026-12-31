import type { RegistrationTransaction } from '../repositories/registration-transaction';
import type { RosterOperation } from './roster-access.commands';

export interface IAuthorizeRosterAccessUseCase {
  execute<T>(
    command: { organizationId: string; authorization?: string; operation: RosterOperation },
    work: (transaction: RegistrationTransaction, accountId: string) => Promise<T>,
  ): Promise<T>;
}
