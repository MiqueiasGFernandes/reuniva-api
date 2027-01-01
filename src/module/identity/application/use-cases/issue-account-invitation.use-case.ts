import { Inject, Injectable } from '@nestjs/common';
import { isEmail } from 'class-validator';
import { APPLICATION_LOGGER, type IApplicationLoggerPort } from '../../../../application/ports/logger.port';
import { ACCESS_TOKEN_PORT, type IAccessTokenPort } from '../ports/access-token.port';
import { ACCOUNT_INVITATIONS, type IAccountInvitationRepository } from '../ports/account-invitation.repository';
import { EMAIL_GATEWAY, EmailDeliveryRejectedError, type IEmailGatewayPort } from '../ports/email-gateway.port';

import type { IIssueAccountInvitationUseCase } from '../../domain/use-cases/issue-account-invitation.use-case';

@Injectable()
export class IssueAccountInvitationUseCase implements IIssueAccountInvitationUseCase {
  constructor(
    @Inject(ACCOUNT_INVITATIONS) private readonly invitations: IAccountInvitationRepository,
    @Inject(ACCESS_TOKEN_PORT) private readonly tokens: IAccessTokenPort,
    @Inject(EMAIL_GATEWAY) private readonly emailGateway: IEmailGatewayPort,
    @Inject(APPLICATION_LOGGER) private readonly logger: IApplicationLoggerPort,
  ) {}

  async execute(rawEmail: string, publicUrl: string): Promise<void> {
    const email = rawEmail.trim().toLowerCase();
    if (!isEmail(email)) throw new Error('Informe um e-mail válido.');
    const link = new URL('/api/v1/identity/account-invitations/confirmations', publicUrl);
    if (link.protocol !== 'https:' && !(link.protocol === 'http:' && link.hostname === '127.0.0.1')) {
      throw new Error('A URL pública do convite deve usar HTTPS.');
    }
    if (link.username || link.password) throw new Error('A URL pública do convite é inválida.');

    const token = this.tokens.generate();
    link.hash = token;
    const reservation = await this.invitations.reserve(email, token).catch(() => {
      this.reportFailure('account_invitation_reservation_failed', 'Falha ao reservar o convite de acesso.');
      throw new Error('Falha ao reservar o convite de acesso.');
    });
    try {
      await this.emailGateway.send({
        to: email,
        subject: 'Convite para criar sua conta no Reuniva',
        text: `Use o link para definir sua senha. Ele é válido por 24 horas.\n\n${link.href}\n\nSe você já tem conta, entre com suas credenciais habituais.`,
      }, `account-invitation/${reservation.id}`);
    } catch (error) {
      if (error instanceof EmailDeliveryRejectedError) {
        await this.invitations.reject(reservation).catch(() => {
          this.reportFailure('account_invitation_reservation_cleanup_failed', 'Falha ao encerrar a reserva do convite.');
        });
      }
      this.reportFailure('account_invitation_delivery_failed', 'Falha no envio do convite de acesso.');
      throw new Error('Falha no envio do convite de acesso.');
    }
    try {
      const publish = () => this.invitations.publish(reservation);
      if (!await publish().catch(publish)) throw new Error('Reserva indisponível.');
    } catch {
      this.reportFailure('account_invitation_publication_failed', 'Falha na efetivação do convite de acesso.');
      throw new Error('Falha na efetivação do convite de acesso.');
    }
    this.logger.log({
      context: IssueAccountInvitationUseCase.name,
      event: 'account_invitation_sent',
      message: 'Convite de acesso encaminhado ao provedor de e-mail.',
    });
  }

  private reportFailure(event: string, message: string): void {
    this.logger.warn({ context: IssueAccountInvitationUseCase.name, event, message });
  }
}
