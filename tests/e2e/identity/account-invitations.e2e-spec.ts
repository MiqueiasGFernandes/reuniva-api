import { createHash } from 'node:crypto';
import { Logger } from '@nestjs/common';
import { randomUUID } from 'node:crypto';
import { Test } from '@nestjs/testing';
import type { INestApplication } from '@nestjs/common';
import { IssueAccountInvitationUseCase } from '../../../src/module/identity/application/use-cases/issue-account-invitation.use-case';
import { PgAccountInvitationRepository } from '../../../src/module/identity/infrastructure/pg-account-invitation.repository';
import { createOrganizationDetailsFixture } from '../../setup/organization-details.fixture';
import { startOrganizationE2e } from '../../setup/organization-e2e';
import { AppModule } from '../../../src/app.module';
import { configureHttp } from '../../../src/main';
import { REGISTRATION_POOL } from '../../../src/module/organizations/infrastructure/registration-pool.token';
import { REGISTRATION_MAC_KEYS } from '../../../src/module/organizations/application/dtos/registration-mac-keys.dto';
import { hashPassword } from '../../../src/module/identity/infrastructure/providers/scrypt-password.provider';

describe('account invitations', () => {
  const messages: { to: string; text: string }[] = [];
  let rejectDelivery = false;
  const password = 'a secure synthetic passphrase';
  let context: Awaited<ReturnType<typeof startOrganizationE2e>>;

  beforeAll(async () => {
    context = await startOrganizationE2e({
      realIdentity: true,
      emailGateway: { async send(message) { messages.push(message); if (rejectDelivery) throw new Error(message.to); } },
    });
    context.clock.time = Date.now();
  });
  afterAll(async () => { await context?.close(); });

  async function invite(email: string) {
    await context.app.get(IssueAccountInvitationUseCase).execute(email, context.url);
    const message = messages.at(-1)!;
    expect(message.to).toBe(email);
    const link = new URL(message.text.match(/https?:\/\/\S+/)![0]);
    expect((await fetch(link)).status).toBe(200);
    return link.hash.slice(1);
  }

  function post(path: string, body: unknown, headers: Record<string, string> = {}) {
    return fetch(`${context.url}/api/v1/${path}`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', ...headers },
      body: JSON.stringify(body),
    });
  }

  const confirm = (token: string, candidate = password) =>
    post('identity/account-invitations/confirmations', { token, password: candidate });
  const login = (email: string, candidate = password) =>
    post('identity/sessions', { email, password: candidate });

  it('serves the formatted invitation page with a matching script policy', async () => {
    const response = await fetch(`${context.url}/api/v1/identity/account-invitations/confirmations`);
    const html = await response.text();
    const script = html.match(/<script>([\s\S]*?)<\/script>/)?.[1];
    const expectedHash = createHash('sha256').update(script ?? '').digest('base64');
    expect(response.status).toBe(200);
    expect(response.headers.get('content-type')).toContain('text/html');
    expect(response.headers.get('cache-control')).toBe('no-store');
    expect(response.headers.get('referrer-policy')).toBe('no-referrer');
    expect(response.headers.get('content-security-policy')).toContain(`script-src 'sha256-${expectedHash}'`);
    expect(html).toContain('<form hidden>');
    expect(html).toContain('Criar conta no Reuniva');
    expect(html).toContain('location.pathname');
    expect(response.headers.get('content-security-policy')).toContain("form-action 'none'");
  });

  it('lets the recipient retry validation and authenticate only after confirming', async () => {
    const email = 'first@example.test';
    const token = await invite(email);
    expect((await login(email)).status).toBe(401);
    expect((await confirm(token, 'short')).status).toBe(400);
    expect((await confirm(token)).status).toBe(204);
    expect((await login(email)).status).toBe(200);
  });

  it('reissues expired invitations and invalidates an outstanding replacement', async () => {
    const email = 'renew@example.test';
    const expired = await invite(email);
    await context.pool.query(
      `UPDATE identity_account_invitations SET created_at = now() - interval '24 hours',
       expires_at = now(), reserved_until = NULL WHERE email = $1`, [email],
    );
    const replaced = await invite(email);
    const current = await invite(email);
    expect((await confirm(expired)).status).toBe(410);
    const warn = jest.spyOn(Logger.prototype, 'warn').mockImplementation(() => {});
    try {
      const rejected = await confirm(replaced);
      expect(rejected.status).toBe(410);
      const response = await rejected.text();
      expect(response).not.toContain(replaced);
      expect(response).not.toContain(email);
      const logs = JSON.stringify(warn.mock.calls);
      expect(logs).toContain('account_invitation_unavailable');
      expect(logs).not.toContain(replaced);
      expect(logs).not.toContain(email);
      expect(logs).not.toContain(password);
    } finally {
      warn.mockRestore();
    }
    expect((await confirm(current)).status).toBe(204);
  });

  it('keeps the preceding link usable when replacement delivery fails', async () => {
    const email = 'delivery-failure@example.test';
    const previous = await invite(email);
    rejectDelivery = true;
    const warn = jest.spyOn(Logger.prototype, 'warn').mockImplementation(() => {});
    try {
      await expect(context.app.get(IssueAccountInvitationUseCase).execute(email, context.url))
        .rejects.toThrow(/^Falha no envio do convite de acesso[.]$/);
      const diagnostics = JSON.stringify(warn.mock.calls);
      expect(diagnostics).toContain('account_invitation_delivery_failed');
      expect(diagnostics).not.toContain(email);
      expect(diagnostics).not.toContain(previous);
    } finally {
      rejectDelivery = false;
      warn.mockRestore();
    }
    const candidate = new URL(messages.at(-1)!.text.match(/https?:\/\/\S+/)![0]).hash.slice(1);
    expect((await confirm(candidate)).status).toBe(410);
    expect((await confirm(previous)).status).toBe(204);
  });

  it('recovers a local publication failure and sanitizes an unrecoverable one', async () => {
    const repository = context.app.get(PgAccountInvitationRepository);
    const email = 'publication@example.test';
    const previous = await invite(email);
    const publish = jest.spyOn(repository, 'publish');
    const warn = jest.spyOn(Logger.prototype, 'warn').mockImplementation(() => {});
    try {
      publish.mockRejectedValueOnce(new Error(email));
      const recovered = await invite(email);
      expect((await confirm(previous)).status).toBe(410);
      publish.mockRejectedValueOnce(new Error(email)).mockRejectedValueOnce(new Error(email));
      await expect(context.app.get(IssueAccountInvitationUseCase).execute(email, context.url))
        .rejects.toThrow(/^Falha na efetivação do convite de acesso\.$/);
      const diagnostics = JSON.stringify(warn.mock.calls);
      expect(diagnostics).toContain('account_invitation_publication_failed');
      expect(diagnostics).not.toContain(email);
      expect(diagnostics).not.toContain(recovered);
      const failedCandidate = new URL(messages.at(-1)!.text.match(/https?:\/\/\S+/)![0]).hash.slice(1);
      expect((await confirm(failedCandidate)).status).toBe(410);
      await context.pool.query(
        `UPDATE identity_account_invitations SET created_at = now() - interval '2 minutes',
             expires_at = now() + interval '23 hours 58 minutes',
             reserved_until = now() - interval '1 minute'
         WHERE email = $1 AND published_at IS NULL`, [email],
      );
      const retry = await invite(email);
      expect((await confirm(recovered)).status).toBe(410);
      expect((await confirm(retry)).status).toBe(204);
    } finally {
      publish.mockRestore();
      warn.mockRestore();
    }
  });

  it('recognizes a repeated confirmation and preserves an existing account', async () => {
    const email = 'existing@example.test';
    const token = await invite(email);
    expect((await confirm(token)).status).toBe(204);
    expect((await confirm(token)).status).toBe(204);
    const { rows } = await context.pool.query('SELECT id, password_hash FROM identity_accounts WHERE email = $1', [email]);
    expect(rows).toHaveLength(1);
    await expect(context.app.get(IssueAccountInvitationUseCase).execute(email, context.url))
      .rejects.toThrow('Falha na efetivação do convite de acesso.');
    expect((await login(email)).status).toBe(200);
    expect((await context.pool.query('SELECT id, password_hash FROM identity_accounts WHERE email = $1', [email])).rows)
      .toEqual(rows);
  });

  it('does not replace a preexisting account when an invitation is issued', async () => {
    const email = 'preexisting@example.test';
    const existingPassword = 'the existing synthetic passphrase';
    const passwordHash = await hashPassword(existingPassword);
    await context.pool.query(
      `INSERT INTO identity_accounts (id, email, password_hash, state, created_at, updated_at)
       VALUES ($1, $2, $3, 'active', now(), now())`,
      [randomUUID(), email, passwordHash],
    );

    await expect(context.app.get(IssueAccountInvitationUseCase).execute(email, context.url))
      .rejects.toThrow('Falha na efetivação do convite de acesso.');
    const candidate = new URL(messages.at(-1)!.text.match(/https?:\/\/\S+/)![0]).hash.slice(1);
    expect((await confirm(candidate)).status).toBe(410);

    const loginResponse = await login(email, existingPassword);
    expect(loginResponse.status).toBe(200);
    expect(Object.keys(await loginResponse.json())).toEqual(['accessToken']);
    expect((await login(email)).status).toBe(401);
    expect((await context.pool.query(
      'SELECT password_hash FROM identity_accounts WHERE email = $1', [email],
    )).rows).toEqual([{ password_hash: passwordHash }]);
  });

  it('preserves an existing account if one appears before invitation confirmation', async () => {
    const email = 'account-created-during-invitation@example.test';
    const token = await invite(email);
    const existingPassword = 'the existing synthetic passphrase';
    const passwordHash = await hashPassword(existingPassword);
    await context.pool.query(
      `INSERT INTO identity_accounts (id, email, password_hash, state, created_at, updated_at)
       VALUES ($1, $2, $3, 'active', now(), now())`,
      [randomUUID(), email, passwordHash],
    );

    expect((await confirm(token)).status).toBe(410);
    expect((await login(email, existingPassword)).status).toBe(200);
    expect((await login(email)).status).toBe(401);
    expect((await context.pool.query(
      `SELECT accounts.password_hash, invitations.consumed_at
       FROM identity_accounts AS accounts
       JOIN identity_account_invitations AS invitations ON invitations.email = accounts.email
       WHERE accounts.email = $1`, [email],
    )).rows).toEqual([{ password_hash: passwordHash, consumed_at: null }]);
  });

  it('creates distinct identities for different invited email addresses', async () => {
    const emails = ['namesake-one@example.test', 'namesake-two@example.test'];
    for (const email of emails) expect((await confirm(await invite(email))).status).toBe(204);
    const { rows } = await context.pool.query(
      'SELECT id FROM identity_accounts WHERE email = ANY($1::text[])', [emails],
    );
    expect(rows).toHaveLength(2);
    expect(new Set(rows.map((row: { id: string }) => row.id)).size).toBe(2);
  });

  it('keeps a newly created identity out of other churches', async () => {
    const emailA = 'church-a@example.test';
    const emailB = 'church-b@example.test';
    expect((await confirm(await invite(emailA))).status).toBe(204);
    expect((await confirm(await invite(emailB))).status).toBe(204);
    const { accessToken: tokenA } = await (await login(emailA)).json();
    const { accessToken: tokenB } = await (await login(emailB)).json();
    const created = await post('organization-registrations', {
      organization: createOrganizationDetailsFixture(), acceptedTerms: true,
    }, { Authorization: `Bearer ${tokenB}`, 'Idempotency-Key': randomUUID() });
    expect(created.status).toBe(201);
    const { organizationId } = await created.json();
    const forbidden = await fetch(`${context.url}/api/v1/organization-registrations/${organizationId}`, {
      headers: { Authorization: `Bearer ${tokenA}` },
    });
    expect(forbidden.status).toBe(404);
  });
  it('confirms the same invitation concurrently through the public API', async () => {
    const email = 'concurrent-api@example.test';
    const token = await invite(email);
    const responses = await Promise.all([confirm(token), confirm(token)]);
    expect(responses.map(response => response.status)).toEqual([204, 204]);
    const { rows } = await context.pool.query(
      'SELECT id FROM identity_accounts WHERE email = $1', [email],
    );
    expect(rows).toHaveLength(1);
    expect((await login(email)).status).toBe(200);
  });

  it('limits repeated public confirmation attempts', async () => {
    await context.pool.query('DELETE FROM identity_account_confirmation_rate_limits');
    let secondApp: INestApplication | undefined;
    try {
      const module = await Test.createTestingModule({ imports: [AppModule] })
        .overrideProvider(REGISTRATION_POOL).useValue(context.pool)
        .overrideProvider(REGISTRATION_MAC_KEYS).useValue({
          currentVersion: 1, keys: new Map([[1, Buffer.alloc(32, 1)]]),
        })
        .compile();
      secondApp = module.createNestApplication();
      configureHttp(secondApp);
      await secondApp.listen(0, '127.0.0.1');
      const secondUrl = await secondApp.getUrl();
      const confirmOnSecondApp = () => fetch(`${secondUrl}/api/v1/identity/account-invitations/confirmations`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ token: 'a'.repeat(43), password }),
      });

      expect((await confirm('a'.repeat(43), 'short')).status).toBe(400);
      const statuses = [];
      for (let attempt = 0; attempt < 30; attempt++) {
        statuses.push((await (attempt % 2 ? confirmOnSecondApp() : confirm('a'.repeat(43)))).status);
      }
      expect(statuses).toEqual(Array(30).fill(410));
      expect((await confirmOnSecondApp()).status).toBe(429);
    } finally {
      await secondApp?.close();
    }
  });
});
