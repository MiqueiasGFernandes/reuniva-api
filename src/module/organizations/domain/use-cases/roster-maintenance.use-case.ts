import type { ChangeRosterMaintenanceCommand, ListRosterAccessAuditCommand } from './roster-access.commands';
import type { RegistrationTransaction } from '../repositories/registration-transaction';
import type { RosterMembership } from './roster-access.commands';
import type { RosterAccessAuditEvent } from './roster-access.commands';

export interface IGrantRosterMaintenanceUseCase {
  execute(command: ChangeRosterMaintenanceCommand): Promise<void>;
}
export interface IRevokeRosterMaintenanceUseCase {
  execute(command: ChangeRosterMaintenanceCommand): Promise<void>;
}
export interface IListRosterAccessAuditUseCase {
  execute(command: ListRosterAccessAuditCommand): Promise<{
    items: RosterAccessAuditEvent[];
    nextCursor: string | null;
  }>;
}

export interface IAccessRosterAdministrationUseCase {
  execute<T>(
    command: Omit<ChangeRosterMaintenanceCommand, 'targetAccountId'> & { targetAccountId?: string },
    work: (
      transaction: RegistrationTransaction,
      actorAccountId: string,
      target: RosterMembership | null,
    ) => Promise<T>,
  ): Promise<T>;
}
