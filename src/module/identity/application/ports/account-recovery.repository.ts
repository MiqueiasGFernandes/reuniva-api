export const ACCOUNT_RECOVERY_REPOSITORY = Symbol('ACCOUNT_RECOVERY_REPOSITORY');

export type RecoveryDeliveryJob = {
  id: string;
  accountId: string | null;
  keyVersion: number | null;
  attempts: number;
};

export interface IAccountRecoveryRepositoryPort {
  enqueue(email: string, intentId: string, sourceIp: string): Promise<boolean>;
  allowCompletion(sourceIp: string): Promise<boolean>;
  claimDeliveryJobs(): Promise<RecoveryDeliveryJob[]>;
  prepareDelivery(intentId: string, attempts: number, token: string | null): Promise<string | null>;
  markDelivered(intentId: string, attempts: number): Promise<void>;
  retryDelivery(intentId: string, attempts: number): Promise<void>;
  failDelivery(intentId: string, attempts: number): Promise<void>;
  complete(token: string, passwordHash: string): Promise<boolean>;
  cleanup(): Promise<void>;
}
