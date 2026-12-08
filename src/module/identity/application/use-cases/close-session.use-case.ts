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
  ) {}

  execute(accessToken: string): Promise<void> {
    return this.accounts.revokeSession(accessToken);
  }
}
