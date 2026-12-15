import { Inject, Injectable } from '@nestjs/common';
import { APPLICATION_LOGGER, type IApplicationLoggerPort } from '../../../../application/ports/logger.port';
import type { ILeaveOrganizationMembershipUseCase, LeaveOrganizationMembershipCommand } from '../../domain/use-cases/leave-organization-membership.use-case';
import { REGISTRATION_CLOCK, type IClockPort } from '../ports/registration-clock.port';
import { REGISTRATION_IDENTITY, type IRegistrationIdentityPort } from '../ports/registration-identity.port';
import { MEMBERSHIP_INVITATIONS, type IMembershipInvitationsPort } from '../ports/membership-invitations.port';
import { MembershipInvitationError } from '../../domain/exceptions/membership-invitation.error';

@Injectable()
export class LeaveOrganizationMembershipUseCase implements ILeaveOrganizationMembershipUseCase {
  constructor(
    @Inject(REGISTRATION_IDENTITY) private readonly identity: IRegistrationIdentityPort,
    @Inject(MEMBERSHIP_INVITATIONS) private readonly memberships: IMembershipInvitationsPort,
    @Inject(REGISTRATION_CLOCK) private readonly clock: IClockPort,
    @Inject(APPLICATION_LOGGER) private readonly logger: IApplicationLoggerPort,
  ) {}

  async execute({ organizationId, authorization }: LeaveOrganizationMembershipCommand): Promise<void> {
    const accountId = await this.identity.authenticate(authorization);
    if (!accountId) throw new MembershipInvitationError('unauthorized');
    await this.memberships.leave(organizationId, accountId, await this.clock.now());
    this.logger.log({
      context: LeaveOrganizationMembershipUseCase.name,
      event: 'organization_membership_left',
      message: 'Vínculo com a igreja encerrado pela própria pessoa.',
    });
  }
}
