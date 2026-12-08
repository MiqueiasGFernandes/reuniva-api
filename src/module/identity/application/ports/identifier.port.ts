export const IDENTIFIER_PORT = Symbol('IDENTIFIER_PORT');

export interface IIdentifierPort {
  generate<T extends string>(): T;
}
