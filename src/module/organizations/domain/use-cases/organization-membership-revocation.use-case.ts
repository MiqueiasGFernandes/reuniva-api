export interface RevokeOrganizationMembershipCommand {
  organizationId: string;
  targetAccountId: string;
  authorization?: string;
}

export interface IRevokeOrganizationMembershipUseCase {
  execute(command: RevokeOrganizationMembershipCommand): Promise<void>;
}
