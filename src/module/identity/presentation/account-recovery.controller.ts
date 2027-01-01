import { Body, Controller, Get, Header, HttpCode, HttpStatus, Inject, Ip, Post, UsePipes, ValidationPipe } from '@nestjs/common';
import { ProblemError } from '../../../domain/exceptions/problem-error';
import { CompleteAccountRecoveryUseCase } from '../application/use-cases/complete-account-recovery.use-case';
import { RequestAccountRecoveryUseCase } from '../application/use-cases/request-account-recovery.use-case';
import type { ICompleteAccountRecoveryUseCase } from '../domain/use-cases/complete-account-recovery.use-case';
import type { IRequestAccountRecoveryUseCase } from '../domain/use-cases/request-account-recovery.use-case';
import { CompleteAccountRecoveryDto } from './dtos/complete-account-recovery.dto';
import { RequestAccountRecoveryDto } from './dtos/request-account-recovery.dto';
import { accountRecoveryPage } from './account-recovery-page.formatter';

@Controller('identity/recovery-requests')
@UsePipes(new ValidationPipe({
  whitelist: true,
  forbidNonWhitelisted: true,
  exceptionFactory: () => new ProblemError({
    type: 'urn:reuniva:problems:invalid-account-recovery-request',
    title: 'Solicitação inválida',
    status: 400,
    detail: 'Informe um e-mail válido ou abra um link de recuperação e informe uma senha de 12 a 128 caracteres.',
  }),
}))
export class AccountRecoveryController {
  constructor(
    @Inject(RequestAccountRecoveryUseCase) private readonly requestRecovery: IRequestAccountRecoveryUseCase,
    @Inject(CompleteAccountRecoveryUseCase) private readonly completeRecovery: ICompleteAccountRecoveryUseCase,
  ) {}

  @Post()
  @HttpCode(HttpStatus.ACCEPTED)
  @Header('Cache-Control', 'no-store')
  async request(@Body() body: RequestAccountRecoveryDto, @Ip() sourceIp: string): Promise<void> {
    await this.requestRecovery.execute(body.email, sourceIp);
  }

  @Get('completions')
  @Header('Content-Type', 'text/html; charset=utf-8')
  @Header('Cache-Control', 'no-store')
  @Header('Referrer-Policy', 'no-referrer')
  @Header('Content-Security-Policy', accountRecoveryPage.contentSecurityPolicy)
  page(): string {
    return accountRecoveryPage.html;
  }

  @Post('completions')
  @HttpCode(HttpStatus.NO_CONTENT)
  @Header('Cache-Control', 'no-store')
  async complete(@Body() body: CompleteAccountRecoveryDto, @Ip() sourceIp: string): Promise<void> {
    await this.completeRecovery.execute(body.token, body.newPassword, sourceIp);
  }
}
