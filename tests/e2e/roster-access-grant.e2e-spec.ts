import { randomUUID } from 'node:crypto';
import { startRosterAccessE2e } from '../setup/roster-access.fixture';

describe('roster maintenance and audit HTTP contract', () => {
  let context: Awaited<ReturnType<typeof startRosterAccessE2e>>;

  beforeEach(async () => { context = await startRosterAccessE2e(); });
  afterEach(async () => { await context?.close(); });

  function maintenance(organizationId: string, accountId: string) {
    return `${context.url}/api/v1/organizations/${organizationId}/roster-access/${accountId}/maintenance`;
  }

  function audit(organizationId: string) {
    return `${context.url}/api/v1/organizations/${organizationId}/roster-access/audit`;
  }

  it('authenticates the synthetic actors using the real session records', async () => {
    const registration = await fetch(
      `${context.url}/api/v1/organization-registrations/${context.churchA}`,
      { headers: { Authorization: context.adminA.authorization } },
    );
    expect(registration.status).toBe(200);
  });

  it('rejects administrators changing their own maintenance without changing permissions or audit', async () => {
    const { churchA, adminA } = context;
    const headers = { Authorization: adminA.authorization };
    const before = await context.pool.query('SELECT * FROM roster_permissions');
    for (const method of ['PUT', 'DELETE']) {
      const response = await fetch(maintenance(churchA, adminA.accountId), { method, headers });
      expect(response.status).toBe(404);
    }
    expect((await context.pool.query('SELECT * FROM roster_permissions')).rows).toEqual(before.rows);
    expect((await context.pool.query('SELECT * FROM roster_access_audit')).rowCount).toBe(0);
  });

  it('returns automatic membership endings in the church audit', async () => {
    const { churchA, adminA, secretary } = context;
    await context.pool.query(
      `INSERT INTO roster_access_audit
       (organization_id, actor_account_id, target_account_id, action, capability, occurred_at)
       VALUES ($1, NULL, $2, 'membership_end', 'read', now())`,
      [churchA, secretary.accountId],
    );
    const response = await fetch(audit(churchA), { headers: { Authorization: adminA.authorization } });
    expect(response.status).toBe(200);
    expect((await response.json()).items).toEqual([expect.objectContaining({
      organizationId: churchA, actorAccountId: null, targetAccountId: secretary.accountId,
      action: 'membership_end', capability: 'read', occurredAt: expect.stringMatching(/Z$/),
    })]);
  });

  it('applies grants and withdrawals when audit recording fails', async () => {
    const { churchA, adminA, secretary } = context;
    const headers = { Authorization: adminA.authorization };
    await context.pool.query(`CREATE FUNCTION reject_roster_audit() RETURNS trigger LANGUAGE plpgsql AS $$
      BEGIN RAISE EXCEPTION 'Synthetic audit failure'; END; $$;
      CREATE TRIGGER reject_roster_audit BEFORE INSERT ON roster_access_audit
      FOR EACH ROW EXECUTE FUNCTION reject_roster_audit()`);
    for (const method of ['PUT', 'DELETE']) {
      expect((await fetch(maintenance(churchA, secretary.accountId), { method, headers })).status).toBe(204);
      const result = await context.pool.query(`SELECT p.capability FROM roster_permissions p
        JOIN organization_memberships m ON m.id = p.membership_id
        WHERE m.account_id = $1 AND p.capability = 'maintenance'`, [secretary.accountId]);
      expect(result.rowCount).toBe(method === 'PUT' ? 1 : 0);
    }
    const history = await fetch(audit(churchA), { headers });
    expect((await history.json()).items).toEqual([]);
  });

  it('records one grant and one withdrawal for repeated requests from the administrator', async () => {
    const { churchA, adminA, secretary } = context;
    const headers = { Authorization: adminA.authorization };
    const url = maintenance(churchA, secretary.accountId);
    for (const method of ['PUT', 'PUT', 'DELETE', 'DELETE']) {
      const response = await fetch(url, { headers, method });
      expect(response.status).toBe(204);
    }

    const response = await fetch(audit(churchA), { headers });
    expect(response.status).toBe(200);
    const { items, nextCursor } = await response.json();
    const events = items.filter((item: { targetAccountId: string }) =>
      item.targetAccountId === secretary.accountId,
    );
    expect(events).toHaveLength(2);
    expect(events).toEqual(expect.arrayContaining(['grant', 'revoke'].map(action => ({
      organizationId: churchA,
      actorAccountId: adminA.accountId,
      targetAccountId: secretary.accountId,
      action,
      capability: 'maintenance',
      occurredAt: expect.stringMatching(/Z$/),
    }))));
    expect(nextCursor).toBeNull();
  });

  it.each([
    { session: 'missing', authorization: undefined },
    { session: 'unknown', authorization: `Bearer ${'a'.repeat(43)}` },
  ])(
    'rejects grant, withdrawal and audit when the session is $session',
    async ({ authorization }) => {
      const { churchA, secretary } = context;
      const headers: Record<string, string> = authorization ? { Authorization: authorization } : {};
      const url = maintenance(churchA, secretary.accountId);
      const grant = await fetch(url, { method: 'PUT', headers });
      const withdrawal = await fetch(url, { method: 'DELETE', headers });
      const history = await fetch(audit(churchA), { headers });
      for (const response of [grant, withdrawal, history]) {
        expect(response.status).toBe(401);
        expect(response.headers.get('content-type')).toContain('application/problem+json');
      }
    },
  );

  it('paginates only events from the requested church, including events with the same timestamp', async () => {
    const { churchA, churchB, adminA, adminB, secretary, secretaryB, clock } = context;
    const headers = { Authorization: adminA.authorization };
    const url = maintenance(churchA, secretary.accountId);
    const occurredAt = new Date(clock.now()).toISOString();
    for (let pair = 0; pair < 26; pair++) {
      for (const method of ['PUT', 'DELETE']) {
        const response = await fetch(url, { method, headers });
        expect(response.status).toBe(204);
      }
    }
    clock.time += 1000;
    const otherChurchGrant = await fetch(maintenance(churchB, secretaryB.accountId), {
      method: 'PUT',
      headers: { Authorization: adminB.authorization },
    });
    expect(otherChurchGrant.status).toBe(204);

    const first = await fetch(audit(churchA), { headers });
    expect(first.status).toBe(200);
    const firstPage = await first.json();
    expect(firstPage.items).toHaveLength(50);
    expect(firstPage.nextCursor).toEqual(expect.any(String));

    const nextUrl = new URL(audit(churchA));
    nextUrl.searchParams.set('cursor', firstPage.nextCursor);
    const next = await fetch(nextUrl, { headers });
    expect(next.status).toBe(200);
    const nextPage = await next.json();
    expect(nextPage.items).toHaveLength(2);
    expect(nextPage.nextCursor).toBeNull();

    const items: Array<{ action: string }> = [...firstPage.items, ...nextPage.items];
    for (const item of items) {
      expect(item).toEqual({
        organizationId: churchA,
        actorAccountId: adminA.accountId,
        targetAccountId: secretary.accountId,
        action: expect.stringMatching(/^(grant|revoke)$/),
        capability: 'maintenance',
        occurredAt,
      });
    }
    expect(items.filter(item => item.action === 'grant')).toHaveLength(26);
  });

  it('returns the same problem for an account outside the church or an unknown account', async () => {
    const { churchA, adminA, adminB } = context;
    const options = { method: 'PUT', headers: { Authorization: adminA.authorization } };
    const outside = await fetch(maintenance(churchA, adminB.accountId), options);
    const unknown = await fetch(maintenance(churchA, randomUUID()), options);
    for (const response of [outside, unknown]) {
      expect(response.status).toBe(404);
      expect(response.headers.get('content-type')).toContain('application/problem+json');
      expect(await response.json()).toEqual({
        type: 'about:blank',
        title: 'Not Found',
        status: 404,
        detail: 'Resource not found.',
        instance: new URL(response.url).pathname,
      });
    }
  });

  it('refuses a grant by an administrator of another church without changing access or audit', async () => {
    const { churchA, adminB, secretary } = context;
    const before = await context.pool.query('SELECT * FROM roster_permissions');
    const response = await fetch(maintenance(churchA, secretary.accountId), {
      method: 'PUT',
      headers: { Authorization: adminB.authorization },
    });
    expect(response.status).toBe(404);
    expect((await context.pool.query('SELECT * FROM roster_permissions')).rows).toEqual(before.rows);
    expect((await context.pool.query('SELECT * FROM roster_access_audit')).rowCount).toBe(0);
  });

  it('hides the audit history from readers and administrators of other churches', async () => {
    const { churchA, adminB, reader } = context;
    for (const actor of [adminB, reader]) {
      const response = await fetch(audit(churchA), { headers: { Authorization: actor.authorization } });
      expect(response.status).toBe(404);
      expect(await response.json()).toMatchObject({ type: 'about:blank', detail: 'Resource not found.' });
    }
  });

  it('hides the audit history from a secretary with maintenance permission', async () => {
    const { churchA, adminA, secretary } = context;
    const grant = await fetch(maintenance(churchA, secretary.accountId), {
      method: 'PUT',
      headers: { Authorization: adminA.authorization },
    });
    expect(grant.status).toBe(204);
    const response = await fetch(audit(churchA), { headers: { Authorization: secretary.authorization } });
    expect(response.status).toBe(404);
    expect(await response.json()).toMatchObject({ type: 'about:blank', detail: 'Resource not found.' });
  });
  it('rejects nonempty bodies, invalid UUIDs and invalid cursors', async () => {
    const headers = { Authorization: context.adminA.authorization, 'Content-Type': 'application/json' };
    const url = maintenance(context.churchA, context.secretary.accountId);
    expect((await fetch(url, { method: 'PUT', headers, body: JSON.stringify({ granted: true }) })).status).toBe(400);
    expect((await fetch(maintenance('invalid', context.secretary.accountId), { method: 'PUT', headers })).status).toBe(400);
    expect((await fetch(`${audit(context.churchA)}?cursor=invalid`, { headers })).status).toBe(400);
  });

  it('preserves independent read access when maintenance is withdrawn', async () => {
    const headers = { Authorization: context.adminA.authorization };
    const url = maintenance(context.churchA, context.reader.accountId);
    expect((await fetch(url, { method: 'PUT', headers })).status).toBe(204);
    expect((await fetch(url, { method: 'DELETE', headers })).status).toBe(204);
    const capabilities = await context.pool.query(
      `SELECT p.capability FROM roster_permissions p JOIN organization_memberships m ON m.id = p.membership_id
       WHERE m.organization_id = $1 AND m.account_id = $2`, [context.churchA, context.reader.accountId],
    );
    expect(capabilities.rows).toEqual([{ capability: 'read' }]);
  });

  it('refuses delegation by readers and maintainers, including delegation to themselves', async () => {
    const headers = { Authorization: context.adminA.authorization };
    expect((await fetch(maintenance(context.churchA, context.secretary.accountId), { method: 'PUT', headers })).status).toBe(204);
    for (const actor of [context.reader, context.secretary]) {
      for (const target of [actor, context.adminA]) {
        expect((await fetch(maintenance(context.churchA, target.accountId), {
          method: 'PUT', headers: { Authorization: actor.authorization },
        })).status).toBe(404);
      }
    }
    expect((await context.pool.query('SELECT * FROM roster_access_audit')).rowCount).toBe(1);
  });

  it('checks administrative authority again for every audit request and scopes cursors to the church', async () => {
    const { churchA, churchB, adminA, adminB, secretaryB } = context;
    const grant = await fetch(maintenance(churchB, secretaryB.accountId), {
      method: 'PUT', headers: { Authorization: adminB.authorization },
    });
    expect(grant.status).toBe(204);
    const event = (await context.pool.query('SELECT id FROM roster_access_audit WHERE organization_id = $1', [churchB])).rows[0];
    const headers = { Authorization: adminA.authorization };
    expect((await fetch(`${audit(churchA)}?cursor=${event.id}`, { headers })).status).toBe(400);
    await context.pool.query('UPDATE organization_memberships SET is_administrator = false WHERE account_id = $1', [adminA.accountId]);
    expect((await fetch(audit(churchA), { headers })).status).toBe(404);
  });

});
