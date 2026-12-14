import { Inject, Injectable } from '@nestjs/common';
import { APPLICATION_LOGGER, type IApplicationLoggerPort } from '../../../../application/ports/logger.port';
import { ProblemError } from '../../../../domain/exceptions/problem-error';
import { ACCOUNT_INVITATIONS, type IAccountInvitationRepository } from '../ports/account-invitation.repository';
import { CreateAccountUseCase } from './create-account.use-case';

import type { IConfirmAccountInvitationUseCase } from '../../domain/use-cases/confirm-account-invitation.use-case';

@Injectable()
export class ConfirmAccountInvitationUseCase implements IConfirmAccountInvitationUseCase {
  constructor(
    @Inject(ACCOUNT_INVITATIONS) private readonly invitations: IAccountInvitationRepository,
    private readonly accounts: CreateAccountUseCase,
    @Inject(APPLICATION_LOGGER) private readonly logger: IApplicationLoggerPort,
  ) {}

  async execute(token: string, password: string): Promise<void> {
    if (await this.invitations.confirm(token, email => this.accounts.prepare(email, password))) return;
    this.logger.warn({
      context: ConfirmAccountInvitationUseCase.name,
      event: 'account_invitation_unavailable',
      message: 'Confirmação de convite indisponível.',
    });
    throw new ProblemError({
      type: 'urn:reuniva:problems:account-invitation-unavailable',
      title: 'Convite indisponível',
      status: 410,
      detail: 'Entre com sua conta ou solicite um novo convite pelo canal que iniciou seu ingresso.',
    });
  }
}
