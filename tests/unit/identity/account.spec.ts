import { AccountEntity } from '../../../src/module/identity/domain/entities/account.entity';

it('normalizes the account email and retains the password hash without plaintext', () => {
  const createdAt = Date.parse('2026-01-01T00:00:00.000Z');
  const account = AccountEntity.create({
    id: 'account-1',
    email: ' Person@Example.COM ',
    passwordHash: 'scrypt$stored-hash',
    createdAt,
  });

  expect(account.email).toBe('person@example.com');
  expect(account.passwordHash).toBe('scrypt$stored-hash');
  expect(account.createdAt).toBe(createdAt);
  expect(account.isActive()).toBe(true);
  expect(JSON.stringify(account)).not.toContain('Person@Example.COM');
});

it('marks a closed account inactive', () => {
  const account = AccountEntity.create({
    id: 'account-1',
    email: 'person@example.com',
    passwordHash: 'scrypt$stored-hash',
    createdAt: Date.parse('2026-01-01T00:00:00.000Z'),
  }).close(Date.parse('2026-01-02T00:00:00.000Z'));

  expect(account.isActive()).toBe(false);
  expect(account.updatedAt).toBe(Date.parse('2026-01-02T00:00:00.000Z'));
});
