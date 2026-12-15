export interface ICompleteAccountRecoveryUseCase {
  execute(token: string, newPassword: string, sourceIp: string): Promise<void>;
}
