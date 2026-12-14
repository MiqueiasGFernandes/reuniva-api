import { Body, Controller, Get, Header, HttpCode, Ip, Post, UsePipes, ValidationPipe } from '@nestjs/common';
import { IsString, Length, Matches } from 'class-validator';
import { ProblemError } from '../../../domain/exceptions/problem-error';
import { ConfirmAccountInvitationUseCase } from '../application/use-cases/confirm-account-invitation.use-case';
import { accountInvitationPage } from './account-invitation-page.formatter';

class ConfirmInvitationDto {
  @IsString()
  @Matches(/^[A-Za-z0-9_-]{43}$/)
  token!: string;

  @IsString()
  @Length(12, 128)
  password!: string;
}

const confirmationWindowMs = 60_000;
const confirmationAttemptsPerIp = 30;
const maximumTrackedSources = 10_000;

@Controller('identity/account-invitations')
export class AccountInvitationsController {
  private windowEndsAt = 0;
  private readonly attemptsByIp = new Map<string, number>();

  constructor(private readonly confirmInvitation: ConfirmAccountInvitationUseCase) {}

  @Get('confirm')
  @Header('Content-Type', 'text/html; charset=utf-8')
  @Header('Cache-Control', 'no-store')
  @Header('Referrer-Policy', 'no-referrer')
  @Header('Content-Security-Policy', accountInvitationPage.contentSecurityPolicy)
  page(): string {
    return accountInvitationPage.html;
  }

  @Post('confirm')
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
    const now = Date.now();
    if (now >= this.windowEndsAt) {
      this.attemptsByIp.clear();
      this.windowEndsAt = now + confirmationWindowMs;
    }
    const attempts = this.attemptsByIp.get(ip);
    if ((attempts ?? 0) >= confirmationAttemptsPerIp
      || (attempts === undefined && this.attemptsByIp.size >= maximumTrackedSources)) {
      throw new ProblemError({
        type: 'urn:reuniva:problems:account-invitation-rate-limited',
        title: 'Muitas tentativas',
        status: 429,
        detail: 'Aguarde um minuto e tente confirmar o convite novamente.',
      });
    }
    this.attemptsByIp.set(ip, (attempts ?? 0) + 1);
    await this.confirmInvitation.execute(body.token, body.password);
  }
}
