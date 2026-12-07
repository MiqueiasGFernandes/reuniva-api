export const REGISTRATION_MAC_KEYS = Symbol('REGISTRATION_MAC_KEYS');

export type RegistrationMacKeysDto = {
  currentVersion: number;
  keys: ReadonlyMap<number, Buffer>;
};
