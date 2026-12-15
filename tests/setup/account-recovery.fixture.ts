import { randomUUID } from 'node:crypto';
import type { IEmailGatewayPort } from '../../src/module/identity/application/ports/email-gateway.port';
import { hashPassword } from '../../src/module/identity/infrastructure/providers/scrypt-password.provider';
import { startOrganizationE2e } from './organization-e2e';

export async function startAccountRecoveryE2e({ worker = true, emailGateway }: { worker?: boolean; emailGateway?: IEmailGatewayPort } = {}) {
  const messages: { to: string; subject: string; text: string; idempotencyKey?: string }[] = [];
  const previousPublicUrl = process.env.IDENTITY_RECOVERY_PUBLIC_URL;
  let deliveryGate: Promise<void> | undefined;
  let deliveryError: Error | undefined;
  const context = await startOrganizationE2e({
    realIdentity: true,
    accountRecovery: true,
    recoveryWorker: worker,
    emailGateway: emailGateway ?? {
      async send(message, idempotencyKey) {
        messages.push({ ...message, idempotencyKey });
        await deliveryGate;
        if (deliveryError) {
          const error = deliveryError;
          deliveryError = undefined;
          throw error;
        }
      },
    },
  });
  context.clock.time = Date.now();
  process.env.IDENTITY_RECOVERY_PUBLIC_URL = context.url;

  async function createAccount(email: string, state: 'active' | 'closed' = 'active', password = 'a synthetic recovery password') {
    const accountId = randomUUID();
    const passwordHash = await hashPassword(password);
    await context.pool.query(
      `INSERT INTO identity_accounts (id, email, password_hash, state, created_at, updated_at)
       VALUES ($1, lower(btrim($2)), $3, $4, now(), now())`,
      [accountId, email, passwordHash, state],
    );
    return { accountId, email: email.trim().toLowerCase(), password, passwordHash };
  }

  function holdDelivery(gate: Promise<void> | undefined): void {
    deliveryGate = gate;
  }

  function failDelivery(error: Error | undefined): void {
    deliveryError = error;
  }

  return {
    ...context,
    messages,
    createAccount,
    holdDelivery,
    failDelivery,
    async close() {
      try {
        await context.close();
      } finally {
        if (previousPublicUrl === undefined) delete process.env.IDENTITY_RECOVERY_PUBLIC_URL;
        else process.env.IDENTITY_RECOVERY_PUBLIC_URL = previousPublicUrl;
      }
    },
  };
}
