export interface LeaveOrganizationMembershipCommand {
  organizationId: string;
  authorization?: string;
}

export interface ILeaveOrganizationMembershipUseCase {
  execute(command: LeaveOrganizationMembershipCommand): Promise<void>;
}
