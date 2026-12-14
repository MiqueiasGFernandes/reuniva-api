import {
  APPLICATION_LOGGER,
  type IApplicationLoggerPort,
} from '../../../../application/ports/logger.port';
import { Inject, Injectable } from '@nestjs/common';
import {
  IDENTITY_ACCOUNT_REPOSITORY,
  type IIdentityAccountRepositoryPort,
} from '../ports/identity-account.repository';
import type { ICloseSessionUseCase } from '../../domain/use-cases/close-session.use-case';

@Injectable()
export class CloseSessionUseCase implements ICloseSessionUseCase {
  constructor(
    @Inject(IDENTITY_ACCOUNT_REPOSITORY)
    private readonly accounts: IIdentityAccountRepositoryPort,
    @Inject(APPLICATION_LOGGER) private readonly logger: IApplicationLoggerPort,
  ) {}

  async execute(accessToken: string): Promise<void> {
    await this.accounts.revokeSession(accessToken);
    this.logger.log({ context: CloseSessionUseCase.name, event: 'session_closure_applied', message: 'Encerramento da sessão processado.' });
  }
}
