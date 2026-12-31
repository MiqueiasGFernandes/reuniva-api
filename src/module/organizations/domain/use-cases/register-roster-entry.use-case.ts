export interface RegisterRosterEntryCommand {
  organizationId: string;
  memberId: string;
  authorization?: string;
}

export interface IRegisterRosterEntryUseCase {
  execute(command: RegisterRosterEntryCommand): Promise<void>;
}
