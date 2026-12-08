export const EMAIL_GATEWAY = Symbol('EMAIL_GATEWAY');

export interface IEmailGatewayPort {
  send(message: { to: string; subject: string; text: string }): Promise<void>;
}
