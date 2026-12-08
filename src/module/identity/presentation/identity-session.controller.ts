import { Body, Controller, HttpCode, HttpStatus, Inject, Post, UsePipes, ValidationPipe } from '@nestjs/common';
import { CreateSessionUseCase } from '../application/use-cases/create-session.use-case';
import type { ICreateSessionUseCase } from '../domain/use-cases/create-session.use-case';
import { CreateSessionDto } from './dtos/create-session.dto';

@Controller('identity/sessions')
@UsePipes(new ValidationPipe({ whitelist: true, forbidNonWhitelisted: true }))
export class IdentitySessionController {
  constructor(@Inject(CreateSessionUseCase) private readonly createSession: ICreateSessionUseCase) {}

  @Post()
  @HttpCode(HttpStatus.OK)
  async create(@Body() body: CreateSessionDto): Promise<{ accessToken: string }> {
    const accessToken = await this.createSession.execute(body.email, body.password);
    return { accessToken };
  }
}
