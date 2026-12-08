export const ACCESS_TOKEN_PORT = Symbol('ACCESS_TOKEN_PORT');

export interface IAccessTokenPort {
  generate(): string;
}
