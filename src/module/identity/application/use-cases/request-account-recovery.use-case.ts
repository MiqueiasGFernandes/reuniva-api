import { Inject, Injectable } from '@nestjs/common';
import { APPLICATION_LOGGER, type IApplicationLoggerPort } from '../../../../application/ports/logger.port';
import { ProblemError } from '../../../../domain/exceptions/problem-error';
import { ACCOUNT_RECOVERY_REPOSITORY, type IAccountRecoveryRepositoryPort } from '../ports/account-recovery.repository';
import { IDENTIFIER_PORT, type IIdentifierPort } from '../ports/identifier.port';
import type { IRequestAccountRecoveryUseCase } from '../../domain/use-cases/request-account-recovery.use-case';

@Injectable()
export class RequestAccountRecoveryUseCase implements IRequestAccountRecoveryUseCase {
  constructor(
    @Inject(ACCOUNT_RECOVERY_REPOSITORY) private readonly recovery: IAccountRecoveryRepositoryPort,
    @Inject(IDENTIFIER_PORT) private readonly identifiers: IIdentifierPort,
    @Inject(APPLICATION_LOGGER) private readonly logger: IApplicationLoggerPort,
  ) {}

  async execute(email: string, sourceIp: string): Promise<void> {
    const intentId = this.identifiers.generate<string>();
    if (!await this.recovery.enqueue(email, intentId, sourceIp)) {
      throw new ProblemError({
        type: 'urn:reuniva:problems:account-recovery-rate-limited',
        title: 'Muitas solicitações',
        status: 429,
        detail: 'Aguarde alguns minutos e tente solicitar a recuperação novamente.',
      });
    }
    this.logger.log({
      context: RequestAccountRecoveryUseCase.name,
      event: 'account_recovery_requested',
      message: 'Solicitação de recuperação registrada.',
    });
  }
}
