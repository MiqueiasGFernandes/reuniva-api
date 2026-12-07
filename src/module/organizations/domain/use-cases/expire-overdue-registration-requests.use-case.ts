export interface IExpireOverdueRegistrationRequestsUseCase {
  execute(): Promise<{
    count: number;
    failed: number;
    maxDelayMs: number;
    nextDelayMs?: number;
  }>;
}
