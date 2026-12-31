export interface CreateMemberCommand {
  organizationId: string;
  authorization?: string;
  name: string;
  email: string;
  phone: string;
}

export interface ICreateMemberUseCase {
  execute(command: CreateMemberCommand): Promise<{ id: string }>;
}
