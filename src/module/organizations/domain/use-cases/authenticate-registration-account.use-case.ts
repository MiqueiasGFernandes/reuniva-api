export interface IAuthenticateRegistrationAccountUseCase {
  execute(authorizationHeader?: string): Promise<string>;
}
