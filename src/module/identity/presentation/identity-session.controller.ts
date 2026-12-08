import { Body, Controller, Delete, Headers, HttpCode, HttpStatus, Inject, Post, UsePipes, ValidationPipe } from '@nestjs/common';
import { CreateSessionUseCase } from '../application/use-cases/create-session.use-case';
import type { ICreateSessionUseCase } from '../domain/use-cases/create-session.use-case';
import { CloseSessionUseCase } from '../application/use-cases/close-session.use-case';
import type { ICloseSessionUseCase } from '../domain/use-cases/close-session.use-case';
import { CreateSessionDto } from './dtos/create-session.dto';

@Controller('identity/sessions')
@UsePipes(new ValidationPipe({ whitelist: true, forbidNonWhitelisted: true }))
export class IdentitySessionController {
  constructor(
    @Inject(CreateSessionUseCase) private readonly createSession: ICreateSessionUseCase,
    @Inject(CloseSessionUseCase) private readonly closeSession: ICloseSessionUseCase,
  ) {}

  @Delete('current')
  @HttpCode(HttpStatus.NO_CONTENT)
  async close(@Headers('authorization') authorization?: string): Promise<void> {
    const match = /^Bearer ([A-Za-z0-9_-]{43})$/.exec(authorization ?? '');
    if (!match) {
      const { UnauthorizedException } = await import('@nestjs/common');
      throw new UnauthorizedException();
    }
    await this.closeSession.execute(match[1]);
  }

  @Post()
  @HttpCode(HttpStatus.OK)
  async create(@Body() body: CreateSessionDto): Promise<{ accessToken: string }> {
    const accessToken = await this.createSession.execute(body.email, body.password);
    return { accessToken };
  }
}
