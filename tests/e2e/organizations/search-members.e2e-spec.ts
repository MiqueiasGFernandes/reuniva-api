import { startRosterAccessE2e } from '../../setup/roster-access.fixture';

describe('member search', () => {
  let context: Awaited<ReturnType<typeof startRosterAccessE2e>>;
  const name = 'Ana Sintética';

  beforeEach(async () => { context = await startRosterAccessE2e(); });
  afterEach(async () => { await context?.close(); });

  function search(authorization: string, body: object, organizationId = context.churchA) {
    return fetch(`${context.url}/api/v1/organizations/${organizationId}/members/search`, {
      method: 'QUERY',
      headers: { Authorization: authorization, 'Content-Type': 'application/json' },
      body: JSON.stringify(body),
    });
  }

  async function maintenance(method: 'PUT' | 'DELETE', organizationId = context.churchA) {
    const { adminA, adminB, secretary, secretaryB, churchA } = context;
    const [admin, operator] = organizationId === churchA ? [adminA, secretary] : [adminB, secretaryB];
    const response = await fetch(
      `${context.url}/api/v1/organizations/${organizationId}/roster-access/${operator.accountId}/maintenance`,
      { method, headers: { Authorization: admin.authorization } },
    );
    expect(response.status).toBe(204);
  }

  async function addMembers(organizationId: string, memberName: string, count: number) {
    return (await context.pool.query(
      `INSERT INTO member_records (organization_id, id, name, email, phone)
       SELECT $1, gen_random_uuid(), $2, 'synthetic-' || n || '@example.test',
              '+55 11 90000-' || lpad(n::text, 4, '0')
       FROM generate_series(1, $3::integer) n
       RETURNING id, name, email, phone`,
      [organizationId, memberName, count],
    )).rows;
  }

  it('opens the selected homonym and conceals records outside the church', async () => {
    await maintenance('PUT');
    const [, selected] = await addMembers(context.churchA, name, 2);
    const [foreign] = await addMembers(context.churchB, name, 1);
    const { randomUUID } = await import('node:crypto');
    const open = (id: string, authorization = context.secretary.authorization) =>
      fetch(`${context.url}/api/v1/organizations/${context.churchA}/members/${id}`, { headers: { Authorization: authorization } });

    const result = await search(context.secretary.authorization, { name });
    const { items } = await result.json();
    const response = await open(items.find((item: { id: string }) => item.id === selected.id).id);
    expect(response.status).toBe(200);
    expect(response.headers.get('cache-control')).toBe('no-store');
    expect(await response.json()).toEqual(selected);
    expect((await open(selected.id, '')).status).toBe(401);
    expect((await open(selected.id, context.reader.authorization)).status).toBe(404);
    for (const id of [foreign.id, randomUUID()]) {
      const unavailable = await open(id);
      expect(unavailable.status).toBe(404);
      const { instance, ...problem } = await unavailable.json();
      expect(instance).toBe(`/api/v1/organizations/${context.churchA}/members/${id}`);
      expect(problem).toEqual({ type: 'about:blank', title: 'Not Found', detail: 'Resource not found.', status: 404 });
    }
  });

  it('corrects only the selected homonym, preserves stored data on invalid input and audits the responsible account', async () => {
    await maintenance('PUT');
    const [first, selected] = await addMembers(context.churchA, name, 2);
    const [foreign] = await addMembers(context.churchB, name, 1);
    const { secretary, reader, churchA, pool, url } = context;
    const endpoint = (id: string) => `${url}/api/v1/organizations/${churchA}/members/${id}`;
    const patch = (id: string, body: object, authorization = secretary.authorization) =>
      fetch(endpoint(id), {
        method: 'PATCH',
        headers: { Authorization: authorization, 'Content-Type': 'application/json' },
        body: JSON.stringify(body),
      });
    const read = async (id: string) =>
      (await fetch(endpoint(id), { headers: { Authorization: secretary.authorization } })).json();

    const email = 'corrected@example.test';
    const invalid = await patch(selected.id, { email, phone: null });
    expect(invalid.status).toBe(400);
    expect(await invalid.json()).toMatchObject({ fields: ['phone'] });
    expect((await patch(selected.id, {})).status).toBe(400);
    expect(await read(selected.id)).toEqual(selected);
    expect((await patch(selected.id, { email }, reader.authorization)).status).toBe(404);
    expect((await patch(foreign.id, { email })).status).toBe(404);

    expect((await patch(selected.id, { email })).status).toBe(204);
    expect((await patch(selected.id, { email })).status).toBe(204);
    expect(await read(first.id)).toEqual(first);
    expect(await read(selected.id)).toEqual({ ...selected, email });
    expect((await pool.query('SELECT email FROM member_records WHERE id = $1', [foreign.id])).rows)
      .toEqual([{ email: foreign.email }]);
    expect((await pool.query('SELECT * FROM member_correction_audit')).rows).toEqual([{
      id: expect.any(String),
      organization_id: churchA,
      member_id: selected.id,
      actor_account_id: secretary.accountId,
      action: 'correct',
      occurred_at: expect.any(Date),
    }]);
  });

  it('admits only the selected member and records the entry once', async () => {
    await maintenance('PUT');
    const [, selected] = await addMembers(context.churchA, name, 2);
    const [foreign] = await addMembers(context.churchB, name, 1);
    const { secretary, reader, churchA, pool, url } = context;
    const admit = (id: string, authorization = secretary.authorization) =>
      fetch(`${url}/api/v1/organizations/${churchA}/members/${id}/roster-entry`, {
        method: 'PUT', headers: { Authorization: authorization },
      });
    const activeRoster = () => pool.query(
      `SELECT member.id, member.name, entry.entered_by_account_id, entry.entered_at
       FROM roster_entries AS entry
       JOIN member_records AS member ON (member.organization_id, member.id) = (entry.organization_id, entry.member_id)
       WHERE entry.organization_id = $1 AND entry.exited_at IS NULL`, [churchA],
    );

    const accounts = (await pool.query('SELECT count(*) FROM identity_accounts')).rows;
    expect((await activeRoster()).rowCount).toBe(0);
    expect((await admit(selected.id, '')).status).toBe(401);
    expect((await admit(selected.id, reader.authorization)).status).toBe(404);
    expect((await admit(foreign.id)).status).toBe(404);
    const responses = await Promise.all([admit(selected.id), admit(selected.id)]);
    expect(responses.map(response => response.status)).toEqual([204, 204]);
    expect((await activeRoster()).rows).toEqual([{
      id: selected.id,
      name,
      entered_by_account_id: secretary.accountId,
      entered_at: expect.any(Date),
    }]);
    expect((await pool.query('SELECT count(*) FROM identity_accounts')).rows).toEqual(accounts);
  });

  it('closes only the selected membership and preserves exit audit on retry', async () => {
    await maintenance('PUT');
    const { secretary, reader, churchA, churchB, pool, url } = context;
    const [selected, homonym] = await addMembers(churchA, name, 2);
    const [foreign] = await addMembers(churchB, name, 1);
    const move = (method: string, id: string, authorization = secretary.authorization) =>
      fetch(`${url}/api/v1/organizations/${churchA}/members/${id}/roster-entry`, {
        method, headers: { Authorization: authorization },
      });
    for (const member of [selected, homonym]) {
      expect((await move('PUT', member.id)).status).toBe(204);
    }
    const active = async () => (await pool.query(
      'SELECT member_id FROM roster_entries WHERE organization_id = $1 AND exited_at IS NULL', [churchA],
    )).rows;
    const history = async () => (await pool.query(
      'SELECT entered_at, exited_at, exited_by_account_id FROM roster_entries WHERE member_id = $1', [selected.id],
    )).rows;
    expect(await active()).toHaveLength(2);
    expect((await move('DELETE', selected.id, '')).status).toBe(401);
    expect((await move('DELETE', selected.id, reader.authorization)).status).toBe(404);
    expect((await move('DELETE', foreign.id)).status).toBe(404);
    expect(await active()).toHaveLength(2);
    expect((await move('DELETE', selected.id)).status).toBe(204);
    expect(await active()).toEqual([{ member_id: homonym.id }]);
    const exit = await history();
    expect(exit).toEqual([{
      entered_at: expect.any(Date),
      exited_at: expect.any(Date),
      exited_by_account_id: secretary.accountId,
    }]);
    expect((await move('DELETE', selected.id)).status).toBe(204);
    expect(await history()).toEqual(exit);
    expect((await move('PUT', selected.id)).status).toBe(204);
    expect(await active()).toHaveLength(2);
    expect(await history()).toEqual(expect.arrayContaining(exit));
  });

  it('lists only active members of the authorized church with email and paginated total', async () => {
    await maintenance('PUT');
    await maintenance('PUT', context.churchB);
    const { secretary, secretaryB, reader, churchA, churchB, url } = context;
    const [ana, bia] = await Promise.all([
      addMembers(churchA, 'Ana Sintética', 1).then(([member]) => member),
      addMembers(churchA, 'Bia Sintética', 1).then(([member]) => member),
    ]);
    const [foreign] = await addMembers(churchB, 'Outra Igreja', 1);
    const move = (method: string, church: string, id: string, authorization: string) =>
      fetch(`${url}/api/v1/organizations/${church}/members/${id}/roster-entry`, {
        method, headers: { Authorization: authorization },
      });
    const list = (authorization: string, query = '', church = churchA) =>
      fetch(`${url}/api/v1/organizations/${church}/members${query}`, {
        headers: { Authorization: authorization },
      });

    expect(await (await list(reader.authorization)).json()).toEqual({ items: [], total: 0 });
    for (const member of [ana, bia]) {
      expect((await move('PUT', churchA, member.id, secretary.authorization)).status).toBe(204);
    }
    expect((await move('PUT', churchB, foreign.id, secretaryB.authorization)).status).toBe(204);
    const second = await list(reader.authorization, '?page=2&pageSize=1&sortBy=name&order=asc');
    expect(second.headers.get('cache-control')).toBe('no-store');
    expect(await second.json()).toEqual({ items: [{ name: bia.name, email: bia.email }], total: 2 });
    expect(await (await list(reader.authorization, '?page=3&pageSize=1')).json()).toEqual({ items: [], total: 2 });
    expect(await (await list(reader.authorization, '?pageSize=1&sortBy=name&order=desc')).json())
      .toEqual({ items: [{ name: bia.name, email: bia.email }], total: 2 });
    await context.pool.query(
      `INSERT INTO member_creation_audit (organization_id, member_id, actor_account_id, occurred_at)
       VALUES ($1, $2, $4, '2026-01-02'), ($1, $3, $4, '2026-01-01')`,
      [churchA, ana.id, bia.id, secretary.accountId],
    );
    expect(await (await list(reader.authorization, '?sortBy=createdAt&order=asc&pageSize=1')).json())
      .toEqual({ items: [{ name: bia.name, email: bia.email }], total: 2 });
    expect(await (await list(reader.authorization, '?pageSize=1')).json())
      .toEqual({ items: [{ name: ana.name, email: ana.email }], total: 2 });
    expect((await list(reader.authorization, '?sortBy=email')).status).toBe(400);
    expect((await list(reader.authorization, '?order=invalid')).status).toBe(400);
    expect((await list(reader.authorization, '?pageSize=101')).status).toBe(400);
    expect((await list(reader.authorization, '?page=1&page=2')).status).toBe(400);
    expect((await list(reader.authorization, '', churchB)).status).toBe(404);

    expect((await move('DELETE', churchA, ana.id, secretary.authorization)).status).toBe(204);
    expect(await (await list(reader.authorization)).json()).toEqual({
      items: [{ name: bia.name, email: bia.email }], total: 1,
    });
    await maintenance('DELETE');
    expect((await list(secretary.authorization)).status).toBe(404);
  });

  it('returns distinct homonyms and only permitted fields, with tenant-scoped counts', async () => {
    await maintenance('PUT');
    const expected = await addMembers(context.churchA, name, 2);
    const before = await search(context.secretary.authorization, { name: 'ana sint' });
    expect(before.status).toBe(200);
    expect(before.headers.get('cache-control')).toBe('no-store');
    expect(before.url).not.toContain('?');
    const result = await before.json();
    expect(result).toEqual({ items: expect.arrayContaining(expected), total: 2 });
    expect(result.items).toHaveLength(2);

    await addMembers(context.churchB, name, 1);
    await addMembers(context.churchB, 'Somente na outra igreja', 1);
    const after = await search(context.secretary.authorization, { name });
    expect(await after.json()).toEqual(result);
    const empty = await search(context.secretary.authorization, { name: 'outra igreja' });
    expect(await empty.json()).toEqual({ items: [], total: 0 });
  });

  it('retains the matching total across pages and treats punctuation literally', async () => {
    await maintenance('PUT');
    await addMembers(context.churchA, 'Nome % sintético', 26);
    await addMembers(context.churchA, 'Nome comum', 1);
    const query = async (page: number) =>
      (await search(context.secretary.authorization, { name: '%', page })).json();
    const first = await query(1);
    const second = await query(2);
    expect(first.total).toBe(26);
    expect(second.total).toBe(26);
    expect(first.items).toHaveLength(25);
    expect(second.items).toHaveLength(1);
    expect(first.items.map((item: { id: string }) => item.id)).not.toContain(second.items[0].id);
    expect(await query(3)).toEqual({ items: [], total: 26 });

    const custom = await search(context.secretary.authorization, { name: '%', page: 2, pageSize: 15 });
    expect(custom.status).toBe(200);
    const customResult = await custom.json();
    expect(customResult.total).toBe(26);
    expect(customResult.items).toEqual([...first.items, ...second.items].slice(15));
  });

  it('rejects missing authorization, read-only access, other tenants and revoked maintenance', async () => {
    await maintenance('PUT', context.churchB);
    await maintenance('PUT');
    await maintenance('DELETE');
    expect((await search('', { name })).status).toBe(401);
    for (const { authorization } of [context.reader, context.secretaryB, context.secretary]) {
      expect((await search(authorization, { name })).status).toBe(404);
    }
  });

  it('rejects invalid search input without reflecting submitted data', async () => {
    await maintenance('PUT');
    for (const [body, field] of [
      [{ name: ' ' }, 'name'],
      [{ name: ['Pessoa Sintética'] }, 'name'],
      [{ name: 'Pessoa Sintética', page: 0 }, 'page'],
      [{ name: 'Pessoa Sintética', page: 10_001 }, 'page'],
      [{ name: 'Pessoa Sintética', page: null }, 'page'],
      [{ name: 'Pessoa Sintética', pageSize: 0 }, 'pageSize'],
      [{ name: 'Pessoa Sintética', pageSize: 101 }, 'pageSize'],
      [{ name: 'Pessoa Sintética', pageSize: null }, 'pageSize'],
      [{ name: 'Pessoa Sintética', pageSize: 1.5 }, 'pageSize'],
    ] as const) {
      const response = await search(context.secretary.authorization, body);
      expect(response.status).toBe(400);
      expect(await response.json()).toMatchObject({
        code: 'VALIDATION_ERROR',
        fields: [field],
        instance: `/api/v1/organizations/${context.churchA}/members/search`,
      });
    }
  });
});
