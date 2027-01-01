import { startRosterAccessE2e } from '../../setup/roster-access.fixture';

describe('manual member registration', () => {
  let context: Awaited<ReturnType<typeof startRosterAccessE2e>>;
  const details = { name: 'Pessoa Sintética', email: 'member@example.test', phone: '+55 (11) 91234-5678' };

  beforeEach(async () => { context = await startRosterAccessE2e(); });
  afterEach(async () => { await context?.close(); });

  function create(authorization: string, body: object = details) {
    return fetch(`${context.url}/api/v1/organizations/${context.churchA}/members`, {
      method: 'POST',
      headers: { Authorization: authorization, 'Content-Type': 'application/json' },
      body: JSON.stringify(body),
    });
  }

  async function maintenance(method: 'PUT' | 'DELETE', church: string, admin: string, target: string) {
    const response = await fetch(
      `${context.url}/api/v1/organizations/${church}/roster-access/${target}/maintenance`,
      { method, headers: { Authorization: admin } },
    );
    expect(response.status).toBe(204);
  }

  it('creates independent homonymous records and audits creation without changing access', async () => {
    const { pool, churchA, adminA, secretary } = context;
    await maintenance('PUT', churchA, adminA.authorization, secretary.accountId);
    const accessTables = ['identity_accounts', 'organization_memberships', 'roster_permissions'];
    const before = await Promise.all(accessTables.map(table => pool.query(`SELECT * FROM ${table}`)));
    const ids = [];
    for (const body of [details, { ...details, email: 'another@example.test' }]) {
      const response = await create(secretary.authorization, body);
      expect(response.status).toBe(201);
      const { id } = await response.json() as { id: string };
      expect(response.headers.get('location')).toBe(`/api/v1/organizations/${churchA}/members/${id}`);
      expect(id).toMatch(/^[a-f0-9-]{36}$/);
      ids.push(id);
      const record = await pool.query('SELECT name, email, phone FROM member_records WHERE organization_id = $1 AND id = $2', [churchA, id]);
      expect(record.rows).toEqual([body]);
    }
    expect(new Set(ids).size).toBe(2);
    const events = await pool.query('SELECT * FROM member_creation_audit');
    expect(events.rows).toHaveLength(2);
    for (const id of ids) {
      expect(events.rows).toContainEqual({
        member_id: id, organization_id: churchA, actor_account_id: secretary.accountId,
        action: 'create', occurred_at: expect.any(Date),
      });
    }
    const after = await Promise.all(accessTables.map(table => pool.query(`SELECT * FROM ${table}`)));
    expect(after.map(result => result.rows)).toEqual(before.map(result => result.rows));
  });

  it('locates invalid fields and accepts the corrected submission', async () => {
    const { pool, churchA, adminA, secretary } = context;
    await maintenance('PUT', churchA, adminA.authorization, secretary.accountId);
    for (const body of [{}, { name: '  ', email: 'bad', phone: '123' }]) {
      const response = await create(secretary.authorization, body);
      expect(response.status).toBe(400);
      expect(await response.json()).toMatchObject({
        fields: expect.arrayContaining(['name', 'email', 'phone']),
      });
    }
    expect((await pool.query('SELECT id FROM member_records')).rows).toEqual([]);
    expect((await create(secretary.authorization)).status).toBe(201);
  });

  it('rejects read-only, cross-organization and revoked access without creating a record', async () => {
    const { pool, churchA, churchB, adminA, adminB, secretary, secretaryB, reader } = context;
    await maintenance('PUT', churchB, adminB.authorization, secretaryB.accountId);
    await maintenance('PUT', churchA, adminA.authorization, secretary.accountId);
    await maintenance('DELETE', churchA, adminA.authorization, secretary.accountId);
    expect((await create('')).status).toBe(401);
    for (const actor of [reader, secretaryB, secretary]) {
      expect((await create(actor.authorization)).status).toBe(404);
    }
    expect((await pool.query('SELECT id FROM member_records')).rows).toEqual([]);
  });
});
