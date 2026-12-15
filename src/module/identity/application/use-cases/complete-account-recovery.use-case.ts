import { Inject, Injectable } from '@nestjs/common';
import { APPLICATION_LOGGER, type IApplicationLoggerPort } from '../../../../application/ports/logger.port';
import { ProblemError } from '../../../../domain/exceptions/problem-error';
import { InvalidAccountRecoveryError } from '../../domain/exceptions/invalid-account-recovery.error';
import { ACCOUNT_RECOVERY_REPOSITORY, type IAccountRecoveryRepositoryPort } from '../ports/account-recovery.repository';
import { PASSWORD_HASHER, type IPasswordHasherPort } from '../ports/password-hasher.port';
import type { ICompleteAccountRecoveryUseCase } from '../../domain/use-cases/complete-account-recovery.use-case';

@Injectable()
export class CompleteAccountRecoveryUseCase implements ICompleteAccountRecoveryUseCase {
  constructor(
    @Inject(ACCOUNT_RECOVERY_REPOSITORY) private readonly recovery: IAccountRecoveryRepositoryPort,
    @Inject(PASSWORD_HASHER) private readonly passwords: IPasswordHasherPort,
    @Inject(APPLICATION_LOGGER) private readonly logger: IApplicationLoggerPort,
  ) {}

  async execute(token: string, newPassword: string, sourceIp: string): Promise<void> {
    if (!await this.recovery.allowCompletion(sourceIp)) {
      throw new ProblemError({
        type: 'urn:reuniva:problems:account-recovery-rate-limited',
        title: 'Muitas tentativas',
        status: 429,
        detail: 'Aguarde um minuto e tente concluir a recuperação novamente.',
      });
    }
    const passwordHash = await this.passwords.hash(newPassword);
    if (!await this.recovery.complete(token, passwordHash)) {
      this.logger.warn({
        context: CompleteAccountRecoveryUseCase.name,
        event: 'account_recovery_unavailable',
        message: 'Conclusão de recuperação indisponível.',
      });
      throw new InvalidAccountRecoveryError();
    }
    this.logger.log({
      context: CompleteAccountRecoveryUseCase.name,
      event: 'account_recovery_completed',
      message: 'Senha atualizada e sessões anteriores revogadas.',
    });
  }
}
