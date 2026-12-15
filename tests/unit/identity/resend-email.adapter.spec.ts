import { EmailDeliveryRejectedError } from '../../../src/module/identity/application/ports/email-gateway.port';
import { ResendEmailAdapter } from '../../../src/module/identity/infrastructure/providers/resend-email.adapter';

describe('Resend email adapter', () => {
  const message = { to: 'recipient@example.test', subject: 'Invitation', text: 'Synthetic invitation' };
  const originalEnv = process.env;

  beforeEach(() => {
    process.env = {
      ...originalEnv,
      RESEND_API_KEY: 'test-api-key',
      IDENTITY_INVITATION_FROM: 'Reuniva <convite@example.test>',
    };
  });
  afterEach(() => {
    jest.restoreAllMocks();
    process.env = originalEnv;
  });

  it('sends a plain-text invitation to the configured API', async () => {
    const fetch = jest.spyOn(globalThis, 'fetch').mockResolvedValue(new Response('{"id":"test"}'));
    await new ResendEmailAdapter().send(message);
    expect(fetch).toHaveBeenCalledWith('https://api.resend.com/emails', expect.objectContaining({
      method: 'POST',
      headers: { Authorization: 'Bearer test-api-key', 'Content-Type': 'application/json' },
      body: JSON.stringify({ ...message, from: process.env.IDENTITY_INVITATION_FROM }),
    }));
  });

  it('retries a timeout with the original idempotency key and payload', async () => {
    const fetch = jest.spyOn(globalThis, 'fetch')
      .mockRejectedValueOnce(new DOMException('timeout', 'TimeoutError'))
      .mockResolvedValueOnce(new Response('{"id":"test"}'));
    await new ResendEmailAdapter().send(message, 'invitation/test');
    expect(fetch).toHaveBeenCalledTimes(2);
    const requests = fetch.mock.calls.map(([, request]) => request);
    expect(requests[0]?.headers).toMatchObject({ 'Idempotency-Key': 'invitation/test' });
    expect(requests[1]?.body).toBe(requests[0]?.body);
    expect(requests[1]?.headers).toEqual(requests[0]?.headers);
  });

  it('preserves a permanent rejection after a transient provider failure', async () => {
    jest.spyOn(globalThis, 'fetch')
      .mockResolvedValueOnce(new Response(null, { status: 503 }))
      .mockResolvedValueOnce(new Response(message.to, { status: 422 }));
    await expect(new ResendEmailAdapter().send(message, 'recovery/test'))
      .rejects.toBeInstanceOf(EmailDeliveryRejectedError);
  });

  it('omits provider details from delivery errors', async () => {
    jest.spyOn(globalThis, 'fetch').mockResolvedValue(new Response(message.to, { status: 422 }));
    await expect(new ResendEmailAdapter().send(message)).rejects.toThrow(/^O provedor recusou o envio\.$/);
  });
});
