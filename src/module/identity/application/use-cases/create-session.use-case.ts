import {
  APPLICATION_LOGGER,
  type IApplicationLoggerPort,
} from '../../../../application/ports/logger.port';
import { Inject, Injectable } from '@nestjs/common';
import { REGISTRATION_CLOCK, type IClockPort } from '../../../organizations/application/ports/registration-clock.port';
import { IDENTITY_ACCOUNT_REPOSITORY, type IIdentityAccountRepositoryPort } from '../ports/identity-account.repository';
import { ACCESS_TOKEN_PORT, type IAccessTokenPort } from '../ports/access-token.port';
import { PASSWORD_VERIFIER, type IPasswordVerifierPort } from '../ports/password-verifier.port';
import type { ICreateSessionUseCase } from '../../domain/use-cases/create-session.use-case';
import { InvalidCredentialsError } from '../../domain/exceptions/invalid-credentials.error';

@Injectable()
export class CreateSessionUseCase implements ICreateSessionUseCase {
  constructor(
    @Inject(REGISTRATION_CLOCK) private readonly clock: IClockPort,
    @Inject(ACCESS_TOKEN_PORT) private readonly accessTokenPort: IAccessTokenPort,
    @Inject(IDENTITY_ACCOUNT_REPOSITORY) private readonly accounts: IIdentityAccountRepositoryPort,
    @Inject(PASSWORD_VERIFIER) private readonly passwords: IPasswordVerifierPort,
    @Inject(APPLICATION_LOGGER) private readonly logger: IApplicationLoggerPort,
  ) {}

  async execute(email: string, password: string): Promise<string> {
    const account = await this.accounts.findByEmail(email);
    const passwordIsValid = await this.passwords.verify(password, account?.passwordHash);
    if (!account?.isActive() || !passwordIsValid) throw new InvalidCredentialsError();

    const accessToken = this.accessTokenPort.generate();
    const created = await this.accounts.createSession(account.id, account.passwordHash, accessToken, await this.clock.now());
    if (!created) throw new InvalidCredentialsError();
    this.logger.log({ context: CreateSessionUseCase.name, event: 'session_created', message: 'Sessão de acesso iniciada.' });
    return accessToken;
  }
}
