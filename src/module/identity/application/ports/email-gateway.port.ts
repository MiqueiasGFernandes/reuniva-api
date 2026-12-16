export const EMAIL_GATEWAY = Symbol('EMAIL_GATEWAY');

export interface IEmailGatewayPort {
  send(message: { to: string; subject: string; text: string; from?: string }, idempotencyKey?: string): Promise<void>;
}

export class EmailDeliveryRejectedError extends Error {}
