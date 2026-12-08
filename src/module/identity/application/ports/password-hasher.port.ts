export const PASSWORD_HASHER = Symbol('PASSWORD_HASHER');

export interface IPasswordHasherPort {
  hash(password: string): Promise<string>;
}
