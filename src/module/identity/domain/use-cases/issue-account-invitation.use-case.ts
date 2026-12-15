export interface IIssueAccountInvitationUseCase {
  execute(email: string, publicUrl: string): Promise<void>;
}
