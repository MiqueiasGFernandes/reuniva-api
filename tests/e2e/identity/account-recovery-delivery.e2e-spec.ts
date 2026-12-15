import { createHash, randomUUID } from 'node:crypto';
import { ResendEmailAdapter } from '../../../src/module/identity/infrastructure/providers/resend-email.adapter';
import type { IEmailGatewayPort } from '../../../src/module/identity/application/ports/email-gateway.port';
import { startAccountRecoveryE2e } from '../../setup/account-recovery.fixture';

const liveResendTest = process.env.RUN_RESEND_E2E === '1' ? it : it.skip;

describe('Resend live account recovery E2E', () => {
  liveResendTest('delivers a recovery link, confirms it locally, and logs in', async () => {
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
          text: `${message.text}\n\n[TESTE E2E ${testId}] Este link usa domínio local isolado para confirmação do fluxo.`,
        };
        await new ResendEmailAdapter().send(testMessage, idempotencyKey);
        sentMessage = testMessage;
      },
    };
    let context: Awaited<ReturnType<typeof startAccountRecoveryE2e>> | undefined;

    try {
      context = await startAccountRecoveryE2e({ emailGateway });
      const account = await context.createAccount(email);
      const request = await fetch(`${context.url}/api/v1/identity/recovery-requests`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email }),
      });
      expect(request.status).toBe(202);

      for (let attempt = 0; attempt < 600 && !sentMessage; attempt++) {
        await new Promise(resolve => setTimeout(resolve, 50));
      }
      expect(sentMessage?.to).toBe(email);
      expect(sentMessage?.subject).toBe('Redefinir senha no Reuniva');
      expect(sentMessage?.text).toContain(`[TESTE E2E ${testId}]`);
      const link = sentMessage?.text.match(
        /http:\/\/127\.0\.0\.1:\d+\/api\/v1\/identity\/recovery-requests\/complete#[A-Za-z0-9_-]{43}/,
      )?.[0];
      expect(link).toBeDefined();
      const token = new URL(link!).hash.slice(1);
      const stored = await context.pool.query<{ token_hash: Buffer }>(
        'SELECT token_hash FROM identity_recovery_tokens WHERE account_id = $1', [account.accountId],
      );
      expect(stored.rows[0].token_hash).toEqual(createHash('sha256').update(token).digest());

      const newPassword = 'a live synthetic recovery password';
      const confirmation = await fetch(`${context.url}/api/v1/identity/recovery-requests/complete`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ token, newPassword }),
      });
      expect(confirmation.status).toBe(204);
      const login = await fetch(`${context.url}/api/v1/identity/sessions`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email, password: newPassword }),
      });
      expect(login.status).toBe(200);
    } finally {
      await context?.close();
      if (previousFrom === undefined) delete process.env.IDENTITY_INVITATION_FROM;
      else process.env.IDENTITY_INVITATION_FROM = previousFrom;
    }
  }, 60_000);
});
