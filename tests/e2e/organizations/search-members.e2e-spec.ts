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
