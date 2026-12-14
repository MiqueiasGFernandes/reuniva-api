import { createHash, randomBytes, randomUUID } from 'node:crypto';
import { PgAccountInvitationRepository } from '../../../src/module/identity/infrastructure/pg-account-invitation.repository';
import { AccountEntity } from '../../../src/module/identity/domain/entities/account.entity';
import { startOrganizationE2e } from '../../setup/organization-e2e';

describe('account invitation persistence', () => {
  let context: Awaited<ReturnType<typeof startOrganizationE2e>>;
  let invitations: PgAccountInvitationRepository;
  const create = async (email: string) => AccountEntity.create({
    id: randomUUID(), email, passwordHash: 'synthetic-hash', createdAt: Date.now(),
  });
  const token = () => randomBytes(32).toString('base64url');
  const digest = (value: string) => createHash('sha256').update(value).digest();

  beforeAll(async () => {
    context = await startOrganizationE2e();
    invitations = context.app.get(PgAccountInvitationRepository);
  });
  afterAll(async () => { await context?.close(); });

  it('publishes only the accepted reservation and rejects concurrent reservations', async () => {
    const email = 'replacement@example.test';
    const oldSecret = token();
    const first = await invitations.reserve(email, oldSecret);
    await expect(invitations.publish(first)).resolves.toBe(true);
    const candidate = token();
    const replacement = await invitations.reserve(email, candidate);
    await expect(invitations.reserve(email, token())).rejects.toThrow();
    await expect(invitations.confirm(candidate, create)).resolves.toBe(false);
    await expect(invitations.publish(replacement)).resolves.toBe(true);
    await expect(invitations.publish(replacement)).resolves.toBe(true);
    await expect(invitations.confirm(oldSecret, create)).resolves.toBe(false);
    await expect(invitations.confirm(candidate, create)).resolves.toBe(true);
  });

  it('recovers an abandoned reservation without allowing a late publication', async () => {
    const email = 'abandoned@example.test';
    const previous = token();
    await invitations.publish(await invitations.reserve(email, previous));
    const abandoned = await invitations.reserve(email, token());
    await context.pool.query(
      `UPDATE identity_account_invitations
       SET created_at = now() - interval '2 minutes', expires_at = now() + interval '23 hours 58 minutes',
           reserved_until = now() - interval '1 minute' WHERE id = $1`, [abandoned.id],
    );
    const current = token();
    const replacement = await invitations.reserve(email, current);
    await expect(invitations.publish(replacement)).resolves.toBe(true);
    await expect(invitations.publish(abandoned)).resolves.toBe(false);
    await expect(invitations.confirm(previous, create)).resolves.toBe(false);
    await expect(invitations.confirm(current, create)).resolves.toBe(true);
  });

  it('preserves the account if the preceding link is consumed during delivery', async () => {
    const email = 'concurrent-delivery@example.test';
    const previous = token();
    const candidate = token();
    await invitations.publish(await invitations.reserve(email, previous));
    const replacement = await invitations.reserve(email, candidate);
    await expect(invitations.confirm(previous, create)).resolves.toBe(true);
    await expect(invitations.publish(replacement)).resolves.toBe(false);
    await expect(invitations.confirm(candidate, create)).resolves.toBe(false);
    await expect(invitations.confirm(previous, create)).resolves.toBe(true);
  });

  it('consumes the same invitation once under simultaneous confirmations', async () => {
    const secret = token();
    const email = 'concurrent@example.test';
    await invitations.publish(await invitations.reserve(email, secret));
    let creations = 0;
    const confirm = () => invitations.confirm(secret, async address => {
      creations++;
      return create(address);
    });
    await expect(Promise.all([confirm(), confirm()])).resolves.toEqual([true, true]);
    expect(creations).toBe(1);
    const { rows } = await context.pool.query(
      'SELECT account_id, token_hash FROM identity_account_invitations WHERE email = $1', [email],
    );
    expect(rows).toEqual([{ account_id: expect.any(String), token_hash: digest(secret) }]);
  });

  it('preserves a preexisting closed account and accepts distinct email identities', async () => {
    const first = 'same-name-a@example.test';
    const second = 'same-name-b@example.test';
    const firstToken = token();
    const secondToken = token();
    await invitations.publish(await invitations.reserve(first, firstToken));
    await invitations.publish(await invitations.reserve(second, secondToken));
    await expect(invitations.confirm(firstToken, create)).resolves.toBe(true);
    await expect(invitations.confirm(secondToken, create)).resolves.toBe(true);
    const before = await context.pool.query(
      "UPDATE identity_accounts SET state = 'closed' WHERE email = $1 RETURNING *", [first],
    );
    const retry = token();
    await expect(invitations.publish(await invitations.reserve(first, retry))).resolves.toBe(false);
    await expect(invitations.confirm(retry, create)).resolves.toBe(false);
    const after = await context.pool.query('SELECT * FROM identity_accounts WHERE email = $1', [first]);
    expect(after.rows).toEqual(before.rows);
    const other = await context.pool.query('SELECT id FROM identity_accounts WHERE email = $1', [second]);
    expect(other.rows[0].id).not.toBe(after.rows[0].id);
  });

  it('deletes terminal invitations past retention and preserves newer records and accounts', async () => {
    const secret = token();
    const email = 'retention@example.test';
    await invitations.publish(await invitations.reserve(email, secret));
    await invitations.confirm(secret, create);
    await context.pool.query(
      `UPDATE identity_account_invitations
       SET created_at = now() - interval '8 days', expires_at = now() - interval '7 days',
           consumed_at = now() - interval '7 days 1 hour', reserved_until = NULL WHERE email = $1`,
      [email],
    );
    await context.pool.query(
      `INSERT INTO identity_account_invitations (email, token_hash, created_at, expires_at, invalidated_at)
       VALUES
        ('expired@example.test', $1, now() - interval '8 days', now() - interval '7 days', NULL),
        ('invalidated@example.test', $2, now() - interval '8 days', now() - interval '7 days', now() - interval '7 days 1 hour'),
        ('recent@example.test', $3, now() - interval '7 days', now() - interval '6 days', NULL)`,
      [digest(token()), digest(token()), digest(token())],
    );
    await expect(invitations.confirm(secret, create)).resolves.toBe(false);
    await invitations.deletePastRetention();
    const result = await context.pool.query(
      'SELECT email FROM identity_account_invitations WHERE email = ANY($1)',
      [[email, 'expired@example.test', 'invalidated@example.test', 'recent@example.test']],
    );
    expect(result.rows).toEqual([{ email: 'recent@example.test' }]);
    expect((await context.pool.query('SELECT id FROM identity_accounts WHERE email = $1', [email])).rowCount).toBe(1);
  });
});
