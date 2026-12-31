import {
  Body,
  Controller,
  Headers,
  HttpException,
  HttpStatus,
  Param,
  ParseUUIDPipe,
  Post,
  ValidationPipe,
} from '@nestjs/common';
import { CreateMemberDto } from '../application/dtos/create-member.dto';
import { CreateMemberUseCase } from '../application/use-cases/create-member.use-case';

const validateMember = new ValidationPipe({
  transform: true,
  whitelist: true,
  forbidNonWhitelisted: true,
  exceptionFactory: errors => new HttpException({
    code: 'VALIDATION_ERROR',
    message: 'Invalid member data',
    fields: errors.map(error => error.property),
  }, HttpStatus.BAD_REQUEST),
});

@Controller('organizations/:organizationId/members')
export class MemberRecordController {
  constructor(private readonly createMember: CreateMemberUseCase) {}

  @Post()
  create(
    @Param('organizationId', new ParseUUIDPipe()) organizationId: string,
    @Headers('authorization') authorization: string | undefined,
    @Body(validateMember) { name, email, phone }: CreateMemberDto,
  ) {
    return this.createMember.execute({ organizationId, authorization, name, email, phone });
  }
}
