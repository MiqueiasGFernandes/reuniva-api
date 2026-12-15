import { Controller, Delete, Headers, HttpCode, Param, ParseUUIDPipe } from '@nestjs/common';
import { RevokeOrganizationMembershipUseCase } from '../application/use-cases/revoke-organization-membership.use-case';
import { LeaveOrganizationMembershipUseCase } from '../application/use-cases/leave-organization-membership.use-case';

@Controller('organizations/:organizationId/memberships')
export class OrganizationMembershipController {
  constructor(
    private readonly revoke: RevokeOrganizationMembershipUseCase,
    private readonly leaveMembership: LeaveOrganizationMembershipUseCase,
  ) {}

  @Delete('current')
  @HttpCode(204)
  leave(
    @Param('organizationId', new ParseUUIDPipe()) organizationId: string,
    @Headers('authorization') authorization: string | undefined,
  ): Promise<void> {
    return this.leaveMembership.execute({ organizationId, authorization });
  }

  @Delete(':accountId')
  @HttpCode(204)
  revokeMembership(
    @Param('organizationId', new ParseUUIDPipe()) organizationId: string,
    @Param('accountId', new ParseUUIDPipe()) targetAccountId: string,
    @Headers('authorization') authorization: string | undefined,
  ): Promise<void> {
    return this.revoke.execute({ organizationId, targetAccountId, authorization });
  }
}
