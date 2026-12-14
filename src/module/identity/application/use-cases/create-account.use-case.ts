import {
  APPLICATION_LOGGER,
  type IApplicationLoggerPort,
} from '../../../../application/ports/logger.port';
import { Inject, Injectable } from '@nestjs/common';
import { REGISTRATION_CLOCK, type IClockPort } from '../../../organizations/application/ports/registration-clock.port';
import { IDENTITY_ACCOUNT_REPOSITORY, type IIdentityAccountRepositoryPort } from '../ports/identity-account.repository';
import { IDENTIFIER_PORT, type IIdentifierPort } from '../ports/identifier.port';
import { PASSWORD_HASHER, type IPasswordHasherPort } from '../ports/password-hasher.port';
import { AccountEntity } from '../../domain/entities/account.entity';
import type { ICreateAccountUseCase } from '../../domain/use-cases/create-account.use-case';

@Injectable()
export class CreateAccountUseCase implements ICreateAccountUseCase {
  constructor(
    @Inject(REGISTRATION_CLOCK) private readonly clock: IClockPort,
    @Inject(IDENTIFIER_PORT) private readonly identifierPort: IIdentifierPort,
    @Inject(IDENTITY_ACCOUNT_REPOSITORY) private readonly accounts: IIdentityAccountRepositoryPort,
    @Inject(PASSWORD_HASHER) private readonly passwords: IPasswordHasherPort,
    @Inject(APPLICATION_LOGGER) private readonly logger: IApplicationLoggerPort,
  ) {}

  async execute(email: string, password: string): Promise<AccountEntity> {
    const account = await this.prepare(email, password);
    await this.accounts.save(account);
    this.logger.log({ context: CreateAccountUseCase.name, event: 'account_created', message: 'Conta de acesso criada.' });
    return account;
  }

  async prepare(email: string, password: string): Promise<AccountEntity> {
    return AccountEntity.create({
      id: this.identifierPort.generate<string>(),
      email,
      passwordHash: await this.passwords.hash(password),
      createdAt: await this.clock.now(),
    });
  }
}
