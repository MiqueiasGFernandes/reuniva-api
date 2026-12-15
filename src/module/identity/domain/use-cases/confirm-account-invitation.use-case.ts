export interface IConfirmAccountInvitationUseCase {
  execute(token: string, password: string): Promise<void>;
}
