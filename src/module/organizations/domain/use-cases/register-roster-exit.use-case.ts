export interface RegisterRosterExitCommand {
  organizationId: string;
  memberId: string;
  authorization?: string;
}

export interface IRegisterRosterExitUseCase {
  execute(command: RegisterRosterExitCommand): Promise<void>;
}
