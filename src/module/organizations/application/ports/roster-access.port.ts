import type {
  RosterAccessAuditEvent,
  RosterMembership,
  RosterCapability,
} from '../../domain/use-cases/roster-access.commands';
import type { RegistrationTransaction } from '../../domain/repositories/registration-transaction';

export type { RosterAccessAuditEvent, RosterMembership } from '../../domain/use-cases/roster-access.commands';

export const ROSTER_ACCESS = Symbol('ROSTER_ACCESS');

export interface IRosterAccessPort {
  transaction<T>(work: (transaction: RegistrationTransaction) => Promise<T>): Promise<T>;
  // Hold the active membership stable until the caller's operation is committed.
  lockActiveMembership(
    transaction: RegistrationTransaction,
    organizationId: string,
    accountId: string,
  ): Promise<RosterMembership | null>;
  lockOrganization(transaction: RegistrationTransaction, organizationId: string): Promise<boolean>;
  endMembership(transaction: RegistrationTransaction, membershipId: string, occurredAt: number): Promise<readonly RosterCapability[]>;
  findCapabilities(
    transaction: RegistrationTransaction,
    membershipId: string,
  ): Promise<readonly RosterCapability[]>;
  grantCapability(
    transaction: RegistrationTransaction,
    membershipId: string,
    capability: RosterCapability,
  ): Promise<boolean>;
  revokeCapability(
    transaction: RegistrationTransaction,
    membershipId: string,
    capability: RosterCapability,
  ): Promise<boolean>;
  appendAuditEvent(transaction: RegistrationTransaction, event: RosterAccessAuditEvent): Promise<boolean>;
  listAuditEvents(
    transaction: RegistrationTransaction,
    organizationId: string,
    cursor?: string,
  ): Promise<{ items: RosterAccessAuditEvent[]; nextCursor: string | null }>;
}
