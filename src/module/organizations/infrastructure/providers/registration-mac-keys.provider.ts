import {
  REGISTRATION_MAC_KEYS,
  type RegistrationMacKeysDto,
} from '../../application/dtos/registration-mac-keys.dto';

const maximumMacKeyVersion = 2_147_483_647;

export const registrationMacKeysProvider = {
  provide: REGISTRATION_MAC_KEYS,
  useFactory: (): RegistrationMacKeysDto => {
    const keys = new Map<number, Buffer>();
    for (const [name, value] of Object.entries(process.env)) {
      const match = /^REGISTRATION_HMAC_KEY_V([1-9][0-9]*)$/.exec(name);
      if (!match) continue;
      const version = Number(match[1]);
      if (version > maximumMacKeyVersion || !value || !/^[a-f0-9]{64}$/i.test(value)) {
        throw new Error('Invalid registration HMAC key configuration');
      }
      keys.set(version, Buffer.from(value, 'hex'));
    }
    return { currentVersion: Math.max(1, ...keys.keys()), keys };
  },
};
