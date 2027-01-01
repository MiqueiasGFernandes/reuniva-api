import { Body, Controller, Get, Header, HttpCode, Inject, Ip, Post, UsePipes, ValidationPipe } from '@nestjs/common';
import { IsString, Length, Matches } from 'class-validator';
import { ProblemError } from '../../../domain/exceptions/problem-error';
import { ConfirmAccountInvitationUseCase } from '../application/use-cases/confirm-account-invitation.use-case';
import { accountInvitationPage } from './account-invitation-page.formatter';
import { ACCOUNT_CONFIRMATION_RATE_LIMITER, type IAccountConfirmationRateLimiterPort } from '../application/ports/account-confirmation-rate-limiter.port';

class ConfirmInvitationDto {
  @IsString()
  @Matches(/^[A-Za-z0-9_-]{43}$/)
  token!: string;

  @IsString()
  @Length(12, 128)
  password!: string;
}

@Controller('identity/account-invitations')
export class AccountInvitationsController {
  constructor(
    private readonly confirmInvitation: ConfirmAccountInvitationUseCase,
    @Inject(ACCOUNT_CONFIRMATION_RATE_LIMITER) private readonly rateLimiter: IAccountConfirmationRateLimiterPort,
  ) {}

  @Get('confirmations')
  @Header('Content-Type', 'text/html; charset=utf-8')
  @Header('Cache-Control', 'no-store')
  @Header('Referrer-Policy', 'no-referrer')
  @Header('Content-Security-Policy', accountInvitationPage.contentSecurityPolicy)
  page(): string {
    return accountInvitationPage.html;
  }

  @Post('confirmations')
  @HttpCode(204)
  @Header('Cache-Control', 'no-store')
  @UsePipes(new ValidationPipe({
    whitelist: true,
    forbidNonWhitelisted: true,
    exceptionFactory: () => new ProblemError({
      type: 'urn:reuniva:problems:invalid-account-invitation-confirmation',
      title: 'Confirmação inválida',
      status: 400,
      detail: 'Abra o link do convite recebido por e-mail e informe uma senha de 12 a 128 caracteres.',
    }),
  }))
  async confirm(@Body() body: ConfirmInvitationDto, @Ip() ip: string): Promise<void> {
    if (!await this.rateLimiter.allow(ip)) {
      throw new ProblemError({
        type: 'urn:reuniva:problems:account-invitation-rate-limited',
        title: 'Muitas tentativas',
        status: 429,
        detail: 'Aguarde um minuto e tente confirmar o convite novamente.',
      });
    }
    await this.confirmInvitation.execute(body.token, body.password);
  }
}
