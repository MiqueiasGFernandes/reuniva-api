import { Body, Controller, Delete, Get, Header, Headers, HttpCode, Param, ParseUUIDPipe, Post, Res, ValidationPipe } from '@nestjs/common';
import { IssueMembershipInvitationDto, MembershipInvitationTokenDto } from '../application/dtos/membership-invitation.dto';
import { ManageMembershipInvitationsUseCase } from '../application/use-cases/manage-membership-invitations.use-case';
import { membershipInvitationPage } from './membership-invitation-page';

const invitationBodyValidation = new ValidationPipe({ whitelist: true, forbidNonWhitelisted: true });

@Controller()
export class MembershipInvitationController {
  constructor(private readonly invitations: ManageMembershipInvitationsUseCase) {}

  @Post('organizations/:organizationId/membership-invitations')
  async issue(
    @Param('organizationId', new ParseUUIDPipe()) organizationId: string,
    @Body(invitationBodyValidation) { email, permissions }: IssueMembershipInvitationDto,
    @Headers('authorization') authorization: string | undefined,
    @Res({ passthrough: true }) response: { status(code: number): unknown },
  ) {
    const result = await this.invitations.execute({ action: 'issue', organizationId, authorization, email, permissions });
    if (!result || !('statusCode' in result) || !('invitationId' in result)) throw new Error('Invalid invitation response');
    response.status(result.statusCode);
    return { invitationId: result.invitationId, expiresAt: result.expiresAt };
  }

  @Get('organizations/:organizationId/membership-invitations/:invitationId')
  @Header('Cache-Control', 'no-store')
  status(
    @Param('organizationId', new ParseUUIDPipe()) organizationId: string,
    @Param('invitationId', new ParseUUIDPipe()) invitationId: string,
    @Headers('authorization') authorization: string | undefined,
  ) {
    return this.invitations.execute({ action: 'status', organizationId, invitationId, authorization });
  }

  @Post('membership-invitations/account-requests')
  @HttpCode(202)
  @Header('Cache-Control', 'no-store')
  async startAccount(@Body(invitationBodyValidation) body: MembershipInvitationTokenDto) {
    const result = await this.invitations.execute({ action: 'startAccount', token: body.token });
    return result && 'message' in result ? { message: result.message } : {};
  }

  @Get('membership-invitations/acceptances')
  @Header('Content-Type', 'text/html; charset=utf-8')
  @Header('Cache-Control', 'no-store')
  @Header('Referrer-Policy', 'no-referrer')
  @Header('Content-Security-Policy', membershipInvitationPage.contentSecurityPolicy)
  acceptPage(): string {
    return membershipInvitationPage.html;
  }

  @Post('membership-invitations/acceptances')
  @HttpCode(204)
  @Header('Cache-Control', 'no-store')
  accept(@Body(invitationBodyValidation) body: MembershipInvitationTokenDto, @Headers('authorization') authorization: string | undefined) {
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
