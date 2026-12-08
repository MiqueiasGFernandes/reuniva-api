import { randomBytes, scrypt as scryptCallback } from 'node:crypto';
import {
  hashPassword,
  passwordVerifierProvider,
} from '../../../src/module/identity/infrastructure/providers/scrypt-password.provider';

const verifier = passwordVerifierProvider.useValue;

it('creates and verifies self-describing scrypt hashes using the current profile', async () => {
  const encodedHash = await hashPassword('correct horse battery staple');
  const [algorithm, cost, blockSize, parallelization, salt, derivedKey] = encodedHash.split('$');

  expect([algorithm, cost, blockSize, parallelization]).toEqual(['scrypt', '16384', '8', '5']);
  expect(salt).toMatch(/^[0-9a-f]{32}$/);
  expect(derivedKey).toMatch(/^[0-9a-f]{128}$/);
  await expect(verifier.verify('correct horse battery staple', encodedHash)).resolves.toBe(true);
  await expect(verifier.verify('incorrect password', encodedHash)).resolves.toBe(false);
});

it('performs dummy verification for a missing account and rejects unsupported profiles', async () => {
  await expect(verifier.verify('password')).resolves.toBe(false);
  await expect(verifier.verify(
    'password',
    `scrypt$999999999$8$1$${'00'.repeat(16)}$${'00'.repeat(64)}`,
  )).resolves.toBe(false);
});

it('continues verifying hashes persisted with the previous scrypt profile', async () => {
  const password = 'legacy password';
  const salt = randomBytes(16);
  const derivedKey = await new Promise<Buffer>((resolve, reject) => {
    scryptCallback(password, salt, 64, { N: 16_384, r: 8, p: 1 }, (error, key) =>
      error ? reject(error) : resolve(key),
    );
  });
  const encodedHash = `scrypt$16384$8$1$${salt.toString('hex')}$${derivedKey.toString('hex')}`;

  await expect(verifier.verify(password, encodedHash)).resolves.toBe(true);
});
