import type { MembershipInvitationCapability, MembershipInvitationStatus } from '../../application/ports/membership-invitations.port';

export type ManageMembershipInvitationsCommand =
  | { action: 'issue'; organizationId: string; authorization?: string; email: string; permissions: MembershipInvitationCapability[] }
  | { action: 'status'; organizationId: string; invitationId: string; authorization?: string }
  | { action: 'startAccount'; token: string }
  | { action: 'accept'; token: string; authorization?: string }
  | { action: 'cancel'; organizationId: string; invitationId: string; authorization?: string };

export type ManageMembershipInvitationsResult =
  | { statusCode: 201 | 202; invitationId: string; expiresAt: string }
  | { statusCode: 202; message: string }
  | MembershipInvitationStatus
  | void;

export interface IManageMembershipInvitationsUseCase {
  execute(command: ManageMembershipInvitationsCommand): Promise<ManageMembershipInvitationsResult>;
}
