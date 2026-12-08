import { randomBytes, randomUUID, createHash } from 'node:crypto';
import { execFileSync } from 'node:child_process';
import { Pool } from 'pg';
import { PgRegistrationTransaction } from '../../../src/module/organizations/infrastructure/pg-organization-registration.repository';
import { PgIdentityAccountRepository } from '../../../src/module/identity/infrastructure/pg-identity-account.repository';
import { AccountEntity } from '../../../src/module/identity/domain/entities/account.entity';

const databaseUrl = process.env.DATABASE_URL ?? (() => {
  const address = execFileSync('docker', [
    'compose', '-f', 'docker-compose.yml', 'port', 'database', '5432',
  ], { encoding: 'utf8' }).trim();
  return `postgresql://org001:org001-test@${address}/org001`;
})();

describe('registration identity integration', () => {
      let pool: Pool;
      let schema: string;

      beforeAll(async () => {
        schema = `identity_${randomUUID().replaceAll('-', '')}`;
        const admin = new Pool({ connectionString: databaseUrl });
        await admin.query(`CREATE SCHEMA ${schema}`);
        pool = new Pool({ connectionString: databaseUrl, options: `-c search_path=${schema}` });
        await pool.query(await import('node:fs/promises').then(fs => fs.readFile('database/migrations/002_create_identity.sql', 'utf8')));
        await admin.end();
      });

      afterAll(async () => {
        await pool?.end();
        if (schema) {
          const admin = new Pool({ connectionString: databaseUrl });
          await admin.query(`DROP SCHEMA IF EXISTS ${schema} CASCADE`);
          await admin.end();
        }
      });

      it('authenticates only active sessions and locks active accounts in the caller transaction', async () => {
        const accountId = randomUUID();
        const token = randomBytes(32).toString('base64url');
        const now = Date.now();
        const account = AccountEntity.create({ id: accountId, email: ' User@Example.com ', passwordHash: 'stored-hash', createdAt: now });
        const repository = new PgIdentityAccountRepository(pool);
        await repository.save(account);
        await pool.query(
          'INSERT INTO identity_sessions (id, account_id, token_hash, created_at, expires_at) VALUES ($1,$2,$3,$4,$5)',
          [randomUUID(), accountId, createHash('sha256').update(token).digest(), new Date(now), new Date(now + 24 * 60 * 60 * 1000)],
        );

        const authenticate = (accessToken?: string) => accessToken ? repository.findActiveAccountIdBySessionToken(accessToken) : Promise.resolve(null);
        expect(await authenticate(token)).toBe(accountId);
        expect(await authenticate('malformed')).toBeNull();

        const client = await pool.connect();
        try {
          await client.query('BEGIN');
          const transaction = new PgRegistrationTransaction(client);
          expect(await repository.lockAccountAndCheckIfActive(transaction, accountId)).toBe(true);
          await client.query("UPDATE identity_accounts SET state = 'closed' WHERE id = $1", [accountId]);
          await client.query('COMMIT');
        } catch (error) {
          await client.query('ROLLBACK');
          throw error;
        } finally {
          client.release();
        }
        expect(await authenticate(token)).toBeNull();
        await pool.query("UPDATE identity_sessions SET created_at = now() - interval '25 hours', expires_at = now() - interval '1 hour' WHERE account_id = $1", [accountId]);
        expect(await authenticate(token)).toBeNull();
      });
    });
