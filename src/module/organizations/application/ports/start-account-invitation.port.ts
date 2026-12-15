export const START_ACCOUNT_INVITATION = Symbol('START_ACCOUNT_INVITATION');

export interface IStartAccountInvitationPort {
  execute(email: string, publicUrl: string): Promise<void>;
}
