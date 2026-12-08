export const PASSWORD_VERIFIER = Symbol('PASSWORD_VERIFIER');

export interface IPasswordVerifierPort {
  verify(password: string, encodedHash?: string): Promise<boolean>;
}
