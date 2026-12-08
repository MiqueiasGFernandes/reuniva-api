export interface ICreateSessionUseCase {
  execute(email: string, password: string): Promise<string>;
}
