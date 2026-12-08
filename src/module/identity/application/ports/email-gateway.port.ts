export const EMAIL_GATEWAY = Symbol('EMAIL_GATEWAY');

export interface EmailGateway {
  send(message: { to: string; subject: string; text: string }): Promise<void>;
}
