import { Injectable } from '@nestjs/common';
import { IssueAccountInvitationUseCase } from '../../identity/application/use-cases/issue-account-invitation.use-case';
import type { IStartAccountInvitationPort } from '../application/ports/start-account-invitation.port';

@Injectable()
export class IssueAccountInvitationAdapter implements IStartAccountInvitationPort {
  constructor(private readonly accountInvitation: IssueAccountInvitationUseCase) {}

  execute(email: string, publicUrl: string): Promise<void> {
    return this.accountInvitation.execute(email, publicUrl);
  }
}
