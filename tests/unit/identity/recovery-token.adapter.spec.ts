import { createHmac } from 'node:crypto';
import { RecoveryTokenAdapter } from '../../../src/module/identity/infrastructure/providers/recovery-token.adapter';

describe('RecoveryTokenAdapter', () => {
  const intentId = '5a264f3e-0459-4c4a-bd73-120f25e88645';
  const currentKey = Buffer.alloc(32, 1);
  const previousKey = Buffer.alloc(32, 2);
  const tokens = new RecoveryTokenAdapter({
    currentVersion: 2,
    keys: new Map([[1, previousKey], [2, currentKey]]),
  });

  it('derives a reproducible URL-safe bearer token for the intent and key version', () => {
    const expected = createHmac('sha256', currentKey)
      .update(`identity-recovery:${intentId}`)
      .digest('base64url');

    expect(tokens.derive(intentId, 2)).toBe(expected);
    expect(tokens.derive(intentId, 2)).toBe(tokens.derive(intentId, 2));
    expect(tokens.derive(intentId, 2)).toMatch(/^[A-Za-z0-9_-]{43}$/);
  });

  it('recreates a token with its retained key version after rotation', () => {
    expect(tokens.derive(intentId, 1)).toBe(
      createHmac('sha256', previousKey).update(`identity-recovery:${intentId}`).digest('base64url'),
    );
    expect(tokens.derive(intentId, 1)).not.toBe(tokens.derive(intentId, 2));
  });

  it('rejects malformed intent identifiers and unavailable key versions without exposing secrets', () => {
    expect(() => tokens.derive('invalid', 2)).toThrow('Invalid recovery token input');
    expect(() => tokens.derive(intentId, 3)).toThrow('Invalid recovery token input');
  });
});
