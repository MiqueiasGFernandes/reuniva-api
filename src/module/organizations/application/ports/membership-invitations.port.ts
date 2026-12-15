export type MembershipInvitationState = 'pending' | 'active' | 'failed' | 'accepted' | 'cancelled' | 'superseded' | 'expired';
export type MembershipInvitationCapability = 'read' | 'maintenance';

export interface MembershipInvitationDelivery {
  id: string;
  organizationId: string;
  email: string;
  inviterAccountId: string;
  grantsRead: boolean;
  grantsMaintenance: boolean;
  tokenHash: Buffer;
  idempotencyKey: string;
  encryptedMessage: Buffer;
  keyVersion: number;
  occurredAt: number;
  expiresAt: number;
}

export interface MembershipInvitationStatus {
  invitationId: string;
  status: MembershipInvitationState;
  expiresAt: number | null;
}

export interface PendingMembershipInvitationDelivery {
  id: string;
  email: string;
  idempotencyKey: string;
  encryptedMessage: Buffer;
  keyVersion: number;
}

export const MEMBERSHIP_INVITATIONS = Symbol('MEMBERSHIP_INVITATIONS');

export interface IMembershipInvitationsPort {
  reserve(delivery: MembershipInvitationDelivery): Promise<void>;
  activate(invitationId: string, occurredAt: number): Promise<boolean>;
  fail(invitationId: string, occurredAt: number): Promise<void>;
  release(invitationId: string): Promise<void>;
  claimPending(occurredAt: number): Promise<PendingMembershipInvitationDelivery[]>;
  cleanRetention(occurredAt: number): Promise<void>;
  findActiveByToken(tokenHash: Buffer, occurredAt: number): Promise<{ email: string } | null>;
  status(organizationId: string, invitationId: string, actorAccountId: string): Promise<MembershipInvitationStatus | null>;
  cancel(organizationId: string, invitationId: string, actorAccountId: string, occurredAt: number): Promise<boolean>;
  accept(tokenHash: Buffer, accountId: string, membershipId: string, occurredAt: number): Promise<boolean>;
  leave(organizationId: string, accountId: string, occurredAt: number): Promise<void>;
}
