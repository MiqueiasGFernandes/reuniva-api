export interface ICloseSessionUseCase {
  execute(accessToken: string): Promise<void>;
}
