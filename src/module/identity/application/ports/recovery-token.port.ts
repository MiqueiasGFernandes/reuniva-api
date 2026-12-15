export const RECOVERY_TOKEN_PORT = Symbol('RECOVERY_TOKEN_PORT');

export interface IRecoveryTokenPort {
  derive(intentId: string, keyVersion: number): string;
}
