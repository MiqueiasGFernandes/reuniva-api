import { ResendEmailAdapter } from '../../../src/module/identity/infrastructure/providers/resend-email.adapter';

const liveResendTest = process.env.RUN_RESEND_E2E === '1' ? it : it.skip;

describe('Resend live delivery', () => {
  liveResendTest('authenticates and delivers a test email', async () => {
    const to = process.env.RESEND_E2E_TO;
    const from = process.env.RESEND_E2E_FROM;
    if (!to || !from || !process.env.RESEND_API_KEY) {
      throw new Error('Configure RESEND_E2E_TO, RESEND_E2E_FROM, and RESEND_API_KEY.');
    }

    const configuredFrom = process.env.IDENTITY_INVITATION_FROM;
    process.env.IDENTITY_INVITATION_FROM = from;
    try {
      await new ResendEmailAdapter().send({
        to,
        subject: 'Reuniva — teste de entrega Resend',
        text: 'Teste de integração de e-mail do Reuniva.',
      });
    } finally {
      if (configuredFrom === undefined) delete process.env.IDENTITY_INVITATION_FROM;
      else process.env.IDENTITY_INVITATION_FROM = configuredFrom;
    }
  }, 15_000);
});
