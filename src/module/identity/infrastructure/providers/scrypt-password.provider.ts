import { randomBytes, scrypt as scryptCallback, timingSafeEqual } from 'node:crypto';
import { PASSWORD_VERIFIER, type IPasswordVerifierPort } from '../../application/ports/password-verifier.port';
import { PASSWORD_HASHER, type IPasswordHasherPort } from '../../application/ports/password-hasher.port';

const SCRYPT_ALGORITHM = 'scrypt';
const SALT_LENGTH_BYTES = 16;
const DERIVED_KEY_LENGTH_BYTES = 64;
const SCRYPT_MEMORY_FACTOR_BYTES = 128;
// Node's maxmem check is approximate and needs room for OpenSSL's working allocations.
const SCRYPT_MAX_MEMORY_MARGIN_BYTES = 1_048_576;

type ScryptProfile = {
  cost: number;
  blockSize: number;
  parallelization: number;
};

// Uses the OWASP 16 MiB scrypt profile to limit memory per simultaneous login.
const CURRENT_SCRYPT_PROFILE: ScryptProfile = {
  cost: 16_384,
  blockSize: 8,
  parallelization: 5,
};

// Existing account hashes use Node's previous default parallelization value.
const LEGACY_SCRYPT_PROFILE: ScryptProfile = {
  cost: 16_384,
  blockSize: 8,
  parallelization: 1,
};

const SUPPORTED_SCRYPT_PROFILES = [CURRENT_SCRYPT_PROFILE, LEGACY_SCRYPT_PROFILE];
const HEX_PATTERN = /^[0-9a-f]+$/i;

const scrypt = (
  password: string,
  salt: Buffer,
  keyLength: number,
  options: { N: number; r: number; p: number; maxmem: number },
) => new Promise<Buffer>((resolve, reject) => {
  scryptCallback(password, salt, keyLength, options, (error, key) => error ? reject(error) : resolve(key));
});

function maxMemoryFor({ cost, blockSize }: ScryptProfile): number {
  return SCRYPT_MEMORY_FACTOR_BYTES * cost * blockSize + SCRYPT_MAX_MEMORY_MARGIN_BYTES;
}

function encodeHash(profile: ScryptProfile, salt: Buffer, hash: Buffer): string {
  return `${SCRYPT_ALGORITHM}$${profile.cost}$${profile.blockSize}$${profile.parallelization}$${salt.toString('hex')}$${hash.toString('hex')}`;
}

function decodeHex(value: string, expectedLengthBytes: number): Buffer | null {
  if (value.length !== expectedLengthBytes * 2 || !HEX_PATTERN.test(value)) return null;
  return Buffer.from(value, 'hex');
}

function parseHash(encodedHash: string) {
  const parts = encodedHash.split('$');
  if (parts.length !== 6 || parts[0] !== SCRYPT_ALGORITHM) return null;

  const profile = SUPPORTED_SCRYPT_PROFILES.find(candidate =>
    parts[1] === String(candidate.cost)
      && parts[2] === String(candidate.blockSize)
      && parts[3] === String(candidate.parallelization));
  if (!profile) return null;

  const salt = decodeHex(parts[4], SALT_LENGTH_BYTES);
  const hash = decodeHex(parts[5], DERIVED_KEY_LENGTH_BYTES);
  return salt && hash ? { profile, salt, hash } : null;
}

export async function hashPassword(password: string): Promise<string> {
  const salt = randomBytes(SALT_LENGTH_BYTES);
  const hash = await scrypt(password, salt, DERIVED_KEY_LENGTH_BYTES, {
    N: CURRENT_SCRYPT_PROFILE.cost,
    r: CURRENT_SCRYPT_PROFILE.blockSize,
    p: CURRENT_SCRYPT_PROFILE.parallelization,
    maxmem: maxMemoryFor(CURRENT_SCRYPT_PROFILE),
  });
  return encodeHash(CURRENT_SCRYPT_PROFILE, salt, hash);
}

const dummyHash = encodeHash(
  CURRENT_SCRYPT_PROFILE,
  Buffer.alloc(SALT_LENGTH_BYTES),
  Buffer.alloc(DERIVED_KEY_LENGTH_BYTES),
);

export const passwordHasherProvider = {
  provide: PASSWORD_HASHER,
  useValue: { hash: hashPassword } satisfies IPasswordHasherPort,
};

export const passwordVerifierProvider = {
  provide: PASSWORD_VERIFIER,
  useValue: {
    async verify(password: string, encodedHash?: string): Promise<boolean> {
      const missingHash = encodedHash === undefined;
      const parsed = parseHash(encodedHash ?? dummyHash);
      if (!parsed) return false;

      const actual = await scrypt(password, parsed.salt, parsed.hash.length, {
        N: parsed.profile.cost,
        r: parsed.profile.blockSize,
        p: parsed.profile.parallelization,
        maxmem: maxMemoryFor(parsed.profile),
      });
      const matches = timingSafeEqual(actual, parsed.hash);
      return !missingHash && matches;
    },
  } satisfies IPasswordVerifierPort,
};
