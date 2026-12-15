import { randomUUID } from 'node:crypto';
import { ResendEmailAdapter } from '../../../src/module/identity/infrastructure/providers/resend-email.adapter';
import { IssueAccountInvitationUseCase } from '../../../src/module/identity/application/use-cases/issue-account-invitation.use-case';
import type { IEmailGatewayPort } from '../../../src/module/identity/application/ports/email-gateway.port';
import { startOrganizationE2e } from '../../setup/organization-e2e';

const liveResendTest = process.env.RUN_RESEND_E2E === '1' ? it : it.skip;

describe('Resend live invitation E2E', () => {
  liveResendTest('sends a real invitation, confirms it locally, and logs in', async () => {
    const email = process.env.RESEND_E2E_TO;
    const from = process.env.RESEND_E2E_FROM;
    if (!email || !from || !process.env.RESEND_API_KEY) {
      throw new Error('Configure RESEND_E2E_TO, RESEND_E2E_FROM, and RESEND_API_KEY.');
    }

    const previousFrom = process.env.IDENTITY_INVITATION_FROM;
    process.env.IDENTITY_INVITATION_FROM = from;
    const testId = randomUUID();
    let sentMessage: { to: string; subject: string; text: string } | undefined;
    const emailGateway: IEmailGatewayPort = {
      async send(message, idempotencyKey) {
        const testMessage = {
          ...message,
          text: `${message.text}\n\n[TESTE E2E ${testId}] Este convite usa domínio fictício; a confirmação acontece somente no ambiente isolado de teste.`,
        };
        await new ResendEmailAdapter().send(testMessage, idempotencyKey);
        sentMessage = testMessage;
      },
    };

    try {
      const context = await startOrganizationE2e({ realIdentity: true, emailGateway });
      try {
        await context.app.get(IssueAccountInvitationUseCase).execute(
          email,
          'https://reuniva.example.invalid',
        );

        expect(sentMessage?.to).toBe(email);
        expect(sentMessage?.subject).toBe('Convite para criar sua conta no Reuniva');
        expect(sentMessage?.text).toContain(`[TESTE E2E ${testId}]`);
        const inviteUrl = sentMessage?.text.match(
          /https:\/\/reuniva\.example\.invalid\/api\/v1\/identity\/account-invitations\/confirm#[A-Za-z0-9_-]{43}/,
        )?.[0];
        expect(inviteUrl).toBeDefined();
        const token = new URL(inviteUrl!).hash.slice(1);
        const invitations = await context.pool.query(
          `SELECT published_at, reserved_until FROM identity_account_invitations WHERE email = $1`,
          [email],
        );
        expect(invitations.rows).toHaveLength(1);
        expect(invitations.rows[0].published_at).not.toBeNull();
        expect(invitations.rows[0].reserved_until).not.toBeNull();

        const password = 'synthetic test account password';
        const confirmation = await fetch(`${context.url}/api/v1/identity/account-invitations/confirm`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ token, password }),
        });
        expect(confirmation.status).toBe(204);

        const login = await fetch(`${context.url}/api/v1/identity/sessions`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ email, password }),
        });
        expect(login.status).toBe(200);
      } finally {
        await context.close();
      }
    } finally {
      if (previousFrom === undefined) delete process.env.IDENTITY_INVITATION_FROM;
      else process.env.IDENTITY_INVITATION_FROM = previousFrom;
    }
  }, 30_000);
});
