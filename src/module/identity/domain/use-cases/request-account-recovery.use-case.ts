export interface IRequestAccountRecoveryUseCase {
  execute(email: string, sourceIp: string): Promise<void>;
}
