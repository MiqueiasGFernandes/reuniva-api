import { registrationMacKeysProvider } from '../../src/module/organizations/infrastructure/providers/registration-mac-keys.provider';

describe('registration MAC keys provider', () => {
  const variable = 'REGISTRATION_HMAC_KEY_V2147483647';
  const previous = process.env[variable];

  afterEach(() => {
    if (previous === undefined) delete process.env[variable];
    else process.env[variable] = previous;
  });

  it('loads a valid versioned key', () => {
    process.env[variable] = 'ab'.repeat(32);
    const keys = registrationMacKeysProvider.useFactory();
    expect(keys.currentVersion).toBe(2147483647);
    expect(keys.keys.get(2147483647)).toEqual(Buffer.from('ab'.repeat(32), 'hex'));
  });

  it('rejects an invalid key', () => {
    process.env[variable] = 'invalid';
    expect(() => registrationMacKeysProvider.useFactory()).toThrow('Invalid registration HMAC key configuration');
  });
});
