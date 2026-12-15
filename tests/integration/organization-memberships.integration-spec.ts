import { randomUUID } from 'node:crypto';
import { applyMigrations } from '../setup/migrations';
import { startRosterAccessE2e } from '../setup/roster-access.fixture';

describe('organization membership persistence', () => {
  let context: Awaited<ReturnType<typeof startRosterAccessE2e>>;

  beforeAll(async () => {
    context = await startRosterAccessE2e({ schemaVersion: 2 });
    const snapshot = async () => ({
      accounts: (await context.pool.query('SELECT * FROM identity_accounts ORDER BY id')).rows,
      organizations: (await context.pool.query('SELECT * FROM organization_registrations ORDER BY organization_id')).rows,
    });
    const original = await snapshot();
    await applyMigrations(context.pool, 2);
    expect(await snapshot()).toEqual(original);
    expect((await context.pool.query('SELECT id FROM organization_membership_invitations')).rows).toEqual([]);
  });
  afterAll(async () => { await context?.close(); });
  beforeEach(async () => { await context.pool.query('DELETE FROM organization_memberships'); });

  function insert(values: {
    id?: string | null;
    organizationId?: string | null;
    accountId?: string | null;
    startedAt?: string | null;
    endedAt?: string | null;
  } = {}) {
    return context.pool.query(
      `INSERT INTO organization_memberships
       (id, organization_id, account_id, started_at, ended_at)
       VALUES ($1, $2, $3, $4, $5) RETURNING *`,
      [
        values.id === undefined ? randomUUID() : values.id,
        values.organizationId === undefined ? context.churchA : values.organizationId,
        values.accountId === undefined ? context.secretary.accountId : values.accountId,
        values.startedAt === undefined ? '2026-12-01T00:00:00Z' : values.startedAt,
        values.endedAt ?? null,
      ],
    );
  }

  it('applies without changing existing organizations or accounts or assigning authority', async () => {
    const account = await context.pool.query('SELECT id FROM identity_accounts WHERE id = $1', [context.secretary.accountId]);
    const organization = await context.pool.query('SELECT organization_id FROM organization_registrations WHERE organization_id = $1', [context.churchA]);
    expect(account.rowCount).toBe(1);
    expect(organization.rowCount).toBe(1);
    const result = await insert();
    expect(result.rows[0].is_administrator).toBe(false);
    expect(result.rows[0].ended_at).toBeNull();
  });

  it.each(['id', 'organizationId', 'accountId', 'startedAt'] as const)(
    'requires %s', async field => {
      await expect(insert({ [field]: null })).rejects.toMatchObject({ code: '23502' });
    },
  );

  it('requires an explicit non-null administrative flag', async () => {
    await expect(context.pool.query(
      `INSERT INTO organization_memberships
       (id, organization_id, account_id, started_at, is_administrator)
       VALUES ($1, $2, $3, now(), NULL)`,
      [randomUUID(), context.churchA, context.secretary.accountId],
    )).rejects.toMatchObject({ code: '23502' });
  });

  it.each(['organizationId', 'accountId'] as const)('rejects unknown %s', async field => {
    await expect(insert({ [field]: randomUUID() })).rejects.toMatchObject({ code: '23503' });
  });

  it('rejects an end before the start and accepts equality', async () => {
    await expect(insert({ endedAt: '2026-11-30T23:59:59Z' })).rejects.toMatchObject({ code: '23514' });
    await expect(insert({ endedAt: '2026-12-01T00:00:00Z' })).resolves.toMatchObject({ rowCount: 1 });
  });

  it('rejects duplicate episode identifiers', async () => {
    const id = randomUUID();
    await insert({ id, endedAt: '2026-12-02T00:00:00Z' });
    await expect(insert({ id })).rejects.toMatchObject({ code: '23505' });
  });

  it('allows the same account in different churches and different accounts in one church', async () => {
    await insert();
    await insert({ organizationId: context.churchB });
    await insert({ accountId: context.reader.accountId });
    const result = await context.pool.query('SELECT id FROM organization_memberships');
    expect(result.rowCount).toBe(3);
  });

  it('preserves the ended episode when a person returns with a new identifier', async () => {
    const first = await insert();
    await expect(insert()).rejects.toMatchObject({ code: '23505' });
    await context.pool.query('UPDATE organization_memberships SET ended_at = $1 WHERE id = $2', [
      '2026-12-02T00:00:00Z', first.rows[0].id,
    ]);
    const next = await insert({ startedAt: '2026-12-03T00:00:00Z' });
    expect(next.rows[0].id).not.toBe(first.rows[0].id);
    const history = await context.pool.query('SELECT ended_at FROM organization_memberships ORDER BY started_at');
    expect(history.rowCount).toBe(2);
    expect(history.rows[0].ended_at.toISOString()).toBe('2026-12-02T00:00:00.000Z');
    expect(history.rows[1].ended_at).toBeNull();
  });

  it('allows exactly one active membership for concurrent inserts', async () => {
    const results = await Promise.allSettled([insert(), insert()]);
    expect(results.filter(result => result.status === 'fulfilled')).toHaveLength(1);
    const failures = results.filter(result => result.status === 'rejected');
    expect(failures).toHaveLength(1);
    expect(failures[0]).toMatchObject({ reason: { code: '23505' } });
    const active = await context.pool.query('SELECT id FROM organization_memberships WHERE ended_at IS NULL');
    expect(active.rowCount).toBe(1);
  });

  it('preserves referenced accounts and organizations even after a membership ends', async () => {
    await insert({ endedAt: '2026-12-02T00:00:00Z' });
    await expect(context.pool.query('DELETE FROM identity_accounts WHERE id = $1', [context.secretary.accountId]))
      .rejects.toMatchObject({ constraint: 'organization_memberships_account_id_fkey' });
    await expect(context.pool.query('DELETE FROM organization_registrations WHERE organization_id = $1', [context.churchA]))
      .rejects.toMatchObject({ constraint: 'organization_memberships_organization_id_fkey' });
  });
});
