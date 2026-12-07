import { Inject, Injectable } from '@nestjs/common';
import type { IAuthenticateRegistrationAccountUseCase } from '../../domain/use-cases/authenticate-registration-account.use-case';
import {
  REGISTRATION_IDENTITY,
  type IRegistrationIdentityPort,
} from '../ports/registration-identity.port';
import { RegistrationError } from '../../domain/exceptions/registration-error';

@Injectable()
export class AuthenticateRegistrationAccountUseCase implements IAuthenticateRegistrationAccountUseCase {
  constructor(
    @Inject(REGISTRATION_IDENTITY) private readonly identity: IRegistrationIdentityPort,
  ) {}

  async execute(authorizationHeader?: string): Promise<string> {
    const accountId = await this.identity.authenticate(authorizationHeader);
    if (!accountId) throw new RegistrationError('UNAUTHORIZED');
    return accountId;
  }
}
