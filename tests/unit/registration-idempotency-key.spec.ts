import { faker } from '@faker-js/faker';
import { RegistrationIdempotencyKey } from '../../src/module/organizations/domain/value-objects/registration-idempotency-key';

describe('RegistrationIdempotencyKey', () => {
  it('normalizes a UUID to its lowercase form', () => {
    const uuid = 'a' + faker.string.uuid().slice(1);
    const key = RegistrationIdempotencyKey.create(uuid.toUpperCase());

    expect(key?.value).toBe(uuid);
  });

  it.each([null, '', 'invalid-key'])('rejects %p', (input) => {
    expect(RegistrationIdempotencyKey.create(input)).toBeNull();
  });
});
