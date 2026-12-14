import { readFile } from 'node:fs/promises';
import { randomUUID } from 'node:crypto';
import { startRosterAccessE2e } from '../../setup/roster-access.fixture';

describe('first administrator persistence', () => {
  let context: Awaited<ReturnType<typeof startRosterAccessE2e>>;
  let membershipId: string;
  beforeAll(async () => {
    context = await startRosterAccessE2e();
    await context.pool.query(await readFile('database/migrations/005_create_first_administrators.sql', 'utf8'));
    membershipId = (await context.pool.query('SELECT id FROM organization_memberships WHERE account_id = $1', [context.adminA.accountId])).rows[0].id;
  });
  afterAll(async () => { await context?.close(); });
  beforeEach(async () => { await context.pool.query('DELETE FROM organization_first_administrators'); });

  function insert(overrides: Record<string, string | null> = {}) {
    const values = { organizationId: context.churchA, actor: context.adminA.accountId,
      target: context.adminA.accountId, membershipId, action: 'first-administrator-designated', at: '2026-12-04T12:00:00Z', ...overrides };
    return context.pool.query(`INSERT INTO organization_first_administrators
      (organization_id, actor_account_id, target_account_id, membership_id, action, occurred_at)
      VALUES ($1, $2, $3, $4, $5, $6)`, Object.values(values));
  }

  it('starts empty, preserves existing records and allows one historical designation', async () => {
    expect((await context.pool.query('SELECT * FROM organization_first_administrators')).rowCount).toBe(0);
    await insert();
    await expect(insert()).rejects.toMatchObject({ code: '23505' });
    expect((await context.pool.query('SELECT id FROM identity_accounts')).rowCount).toBe(5);
  });
  it.each(['organizationId', 'actor', 'target', 'membershipId', 'action', 'at'])('requires %s', async field => {
    await expect(insert({ [field]: null })).rejects.toMatchObject({ code: '23502' });
  });
  it.each(['organizationId', 'membershipId'])('requires a referenced %s', async field => {
    await expect(insert({ [field]: randomUUID() })).rejects.toMatchObject({ code: '23503' });
  });
  it('requires referenced accounts, equal parties and a supported action', async () => {
    const unknown = randomUUID();
    await expect(insert({ actor: unknown, target: unknown })).rejects.toMatchObject({ code: '23503' });
    await expect(insert({ target: context.reader.accountId })).rejects.toMatchObject({ code: '23514' });
    await expect(insert({ action: 'grant' })).rejects.toMatchObject({ code: '23514' });
  });
  it('preserves the original episode and historical evidence after termination', async () => {
    await insert();
    await context.pool.query('UPDATE organization_memberships SET ended_at = now() WHERE id = $1', [membershipId]);
    await expect(context.pool.query('DELETE FROM organization_memberships WHERE id = $1', [membershipId]))
      .rejects.toMatchObject({ constraint: 'organization_first_administrators_membership_id_fkey' });
    await expect(context.pool.query('DELETE FROM identity_accounts WHERE id = $1', [context.adminA.accountId])).rejects.toBeDefined();
    await expect(context.pool.query('DELETE FROM organization_registrations WHERE organization_id = $1', [context.churchA])).rejects.toBeDefined();
    await expect(insert()).rejects.toMatchObject({ code: '23505' });
  });
});
