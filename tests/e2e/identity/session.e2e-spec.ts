import { createHash, randomUUID } from 'node:crypto';
import { hashPassword } from '../../../src/module/identity/infrastructure/providers/scrypt-password.provider';
import { createOrganizationDetailsFixture } from '../../setup/organization-details.fixture';
import { startOrganizationE2e } from '../../setup/organization-e2e';

describe('identity session HTTP contract', () => {
  let context: Awaited<ReturnType<typeof startOrganizationE2e>>;
  const accountId = randomUUID();
  const closedAccountId = randomUUID();
  const email = 'person@example.test';
  const password = 'correct horse battery staple';
  let passwordHash: string;

  beforeAll(async () => {
    context = await startOrganizationE2e({ realIdentity: true });
    passwordHash = await hashPassword(password);
    await context.pool.query(
      `INSERT INTO identity_accounts (id, email, password_hash, state, created_at, updated_at)
       VALUES ($1, $2, $3, 'active', now(), now()), ($4, 'closed@example.test', $3, 'closed', now(), now())`,
      [accountId, email, passwordHash, closedAccountId],
    );
  });

  afterAll(async () => { await context?.close(); });

  function request(body: unknown) {
    return fetch(`${context.url}/api/v1/identity/sessions`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(body),
    });
  }

  it('starts a session without a membership and authenticates an HTTP request with it', async () => {
    context.clock.time = Date.now();
    const response = await request({ email, password });
    const body = await response.json();

    expect(response.status).toBe(200);
    expect(body.accessToken).toMatch(/^[A-Za-z0-9_-]{43}$/);
    const session = await context.pool.query<{ account_id: string; token_hash: Buffer; created_at: Date; expires_at: Date }>(
      'SELECT account_id, token_hash, created_at, expires_at FROM identity_sessions',
    );
    expect(session.rows).toHaveLength(1);
    expect(session.rows[0].account_id).toBe(accountId);
    expect(session.rows[0].token_hash).toEqual(createHash('sha256').update(body.accessToken).digest());
    expect(session.rows[0].expires_at.getTime() - session.rows[0].created_at.getTime()).toBe(24 * 60 * 60 * 1000);

    const headers = {
      Authorization: `Bearer ${body.accessToken}`,
      'Content-Type': 'application/json',
    };
    const created = await fetch(`${context.url}/api/v1/organization-registrations`, {
      method: 'POST',
      headers: { ...headers, 'Idempotency-Key': randomUUID() },
      body: JSON.stringify({ organization: createOrganizationDetailsFixture(), acceptedTerms: true }),
    });
    expect(created.status).toBe(201);
    const registration = await created.json();
    const viewed = await fetch(`${context.url}/api/v1/organization-registrations/${registration.organizationId}`, { headers });
    expect(viewed.status).toBe(200);

    await context.pool.query(
      `UPDATE identity_sessions SET created_at = now() - interval '24 hours' - interval '1 millisecond',
       expires_at = now() - interval '1 millisecond' WHERE token_hash = $1`,
      [session.rows[0].token_hash],
    );
    const expired = await fetch(`${context.url}/api/v1/organization-registrations/${registration.organizationId}`, { headers });
    expect(expired.status).toBe(401);
  });

  it('revokes only the current session and rejects its token on protected requests', async () => {
    const login = await request({ email, password });
    const { accessToken } = await login.json();
    const response = await fetch(`${context.url}/api/v1/identity/sessions/current`, {
      method: 'DELETE', headers: { Authorization: `Bearer ${accessToken}` },
    });
    expect(response.status).toBe(204);
    const rejected = await fetch(`${context.url}/api/v1/organization-registrations/${randomUUID()}`, {
      headers: { Authorization: `Bearer ${accessToken}` },
    });
    expect(rejected.status).toBe(401);
  });

  it('accepts repeated logout for a well-formed token without restoring its session', async () => {
    const login = await request({ email, password });
    const { accessToken } = await login.json();
    const logout = () => fetch(`${context.url}/api/v1/identity/sessions/current`, {
      method: 'DELETE', headers: { Authorization: `Bearer ${accessToken}` },
    });
    expect((await logout()).status).toBe(204);
    expect((await logout()).status).toBe(204);
    expect(await context.pool.query('SELECT revoked_at FROM identity_sessions WHERE token_hash = $1', [
      createHash('sha256').update(accessToken).digest(),
    ])).toMatchObject({ rows: [{ revoked_at: expect.any(Date) }] });
  });

  it.each([undefined, 'Bearer invalid', 'Bearer A'.padEnd(50, 'A')])(
    'rejects a missing or invalid session on an authenticated HTTP operation (%p)', async authorization => {
      const response = await fetch(`${context.url}/api/v1/organization-registrations/${randomUUID()}`, {
        headers: authorization ? { Authorization: authorization } : {},
      });
      expect(response.status).toBe(401);
    },
  );

  it.each([
    { password },
    { email, password: '' },
    { email: 'invalid', password },
    { email, password, unexpected: true },
  ])('rejects invalid request bodies', async body => {
    const response = await request(body);
    expect(response.status).toBe(400);
  });

  it.each([
    [{ email, password: 'incorrect' }],
    [{ email: 'unknown@example.test', password }],
  ])('returns unauthorized for invalid credentials', async body => {
    const response = await request(body);
    expect(response.status).toBe(401);
    expect(await response.json()).toMatchObject({ code: 'UNAUTHORIZED' });
  });

  it('does not distinguish an unknown address, incorrect password, or closed account', async () => {
    const incorrectPassword = await request({ email, password: 'incorrect' });
    const unknownEmail = await request({ email: 'unknown@example.test', password });
    const closedAccount = await request({ email: 'closed@example.test', password });
    expect(incorrectPassword.status).toBe(401);
    expect(unknownEmail.status).toBe(401);
    expect(closedAccount.status).toBe(401);
    const response = await incorrectPassword.json();
    expect(response).toMatchObject({ code: 'UNAUTHORIZED' });
    expect(await unknownEmail.json()).toEqual(response);
    expect(await closedAccount.json()).toEqual(response);
  });
});
