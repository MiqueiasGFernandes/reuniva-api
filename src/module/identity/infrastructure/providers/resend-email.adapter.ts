import { setTimeout as delay } from 'node:timers/promises';
import { EmailDeliveryRejectedError, type IEmailGatewayPort } from '../../application/ports/email-gateway.port';

export class ResendEmailAdapter implements IEmailGatewayPort {
  async send(message: Parameters<IEmailGatewayPort['send']>[0], idempotencyKey?: string): Promise<void> {
    const apiKey = process.env.RESEND_API_KEY;
    const from = message.from ?? process.env.IDENTITY_INVITATION_FROM;
    if (!apiKey || !from) throw new EmailDeliveryRejectedError('Configuração de e-mail indisponível.');

    const body = JSON.stringify({ ...message, from });
    const headers: Record<string, string> = {
      Authorization: `Bearer ${apiKey}`,
      'Content-Type': 'application/json',
    };
    if (idempotencyKey) headers['Idempotency-Key'] = idempotencyKey;

    try {
      await this.sendOnce(body, headers);
    } catch (error) {
      if (!idempotencyKey || error instanceof EmailDeliveryRejectedError) throw error;
      await delay(250);
      try {
        await this.sendOnce(body, headers);
      } catch (retryError) {
        if (retryError instanceof EmailDeliveryRejectedError) throw retryError;
        throw new Error('Não foi possível confirmar o envio.');
      }
    }
  }

  private async sendOnce(body: string, headers: Record<string, string>): Promise<void> {
    const response = await fetch('https://api.resend.com/emails', {
      method: 'POST',
      headers,
      body,
      signal: AbortSignal.timeout(10_000),
      redirect: 'error',
    });
    if (response.ok) {
      const receipt = await response.json() as { id?: unknown } | null;
      if (typeof receipt?.id === 'string' && receipt.id) return;
      throw new Error('Aceite do envio indisponível.');
    }
    const retryable = response.status >= 500 || [408, 429].includes(response.status)
      || (response.status === 409 && await this.isInFlight(response));
    if (!response.bodyUsed) await response.body?.cancel();
    if (retryable) throw new Error('Aceite do envio indisponível.');
    throw new EmailDeliveryRejectedError('O provedor recusou o envio.');
  }

  private async isInFlight(response: Response): Promise<boolean> {
    const body = await response.json() as { name?: string } | null;
    return body?.name === 'concurrent_idempotent_requests';
  }
}
