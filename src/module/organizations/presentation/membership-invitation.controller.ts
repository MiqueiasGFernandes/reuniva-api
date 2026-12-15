import { Body, Controller, Delete, Get, Headers, HttpCode, Param, ParseUUIDPipe, Post, Res } from '@nestjs/common';
import { IssueMembershipInvitationDto, MembershipInvitationTokenDto } from '../application/dtos/membership-invitation.dto';
import { ManageMembershipInvitationsUseCase } from '../application/use-cases/manage-membership-invitations.use-case';

@Controller()
export class MembershipInvitationController {
  constructor(private readonly invitations: ManageMembershipInvitationsUseCase) {}

  @Post('organizations/:organizationId/membership-invitations')
  async issue(
    @Param('organizationId', new ParseUUIDPipe()) organizationId: string,
    @Body() body: IssueMembershipInvitationDto,
    @Headers('authorization') authorization: string | undefined,
    @Res({ passthrough: true }) response: { status(code: number): unknown },
  ) {
    const result = await this.invitations.execute({ action: 'issue', organizationId, authorization, ...body });
    if (!result || !('statusCode' in result) || !('invitationId' in result)) throw new Error('Invalid invitation response');
    response.status(result.statusCode);
    return { invitationId: result.invitationId, expiresAt: result.expiresAt };
  }

  @Get('organizations/:organizationId/membership-invitations/:invitationId')
  status(
    @Param('organizationId', new ParseUUIDPipe()) organizationId: string,
    @Param('invitationId', new ParseUUIDPipe()) invitationId: string,
    @Headers('authorization') authorization: string | undefined,
  ) {
    return this.invitations.execute({ action: 'status', organizationId, invitationId, authorization });
  }

  @Post('membership-invitations/start-account')
  @HttpCode(202)
  async startAccount(@Body() body: MembershipInvitationTokenDto) {
    const result = await this.invitations.execute({ action: 'startAccount', token: body.token });
    return result && 'message' in result ? { message: result.message } : {};
  }

  @Post('membership-invitations/accept')
  @HttpCode(204)
  accept(@Body() body: MembershipInvitationTokenDto, @Headers('authorization') authorization: string | undefined) {
    return this.invitations.execute({ action: 'accept', token: body.token, authorization });
  }

  @Delete('organizations/:organizationId/membership-invitations/:invitationId')
  @HttpCode(204)
  cancel(
    @Param('organizationId', new ParseUUIDPipe()) organizationId: string,
    @Param('invitationId', new ParseUUIDPipe()) invitationId: string,
    @Headers('authorization') authorization: string | undefined,
  ) {
    return this.invitations.execute({ action: 'cancel', organizationId, invitationId, authorization });
  }
}
