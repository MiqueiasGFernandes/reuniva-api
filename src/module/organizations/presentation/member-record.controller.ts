import { GetMemberRecordUseCase } from '../application/use-cases/get-member-record.use-case';
import {
  Body,
  Controller,
  Get,
  Header,
  Headers,
  HttpCode,
  HttpException,
  HttpStatus,
  Param,
  ParseUUIDPipe,
  Post,
  QueryMethod,
  ValidationPipe,
} from '@nestjs/common';
import { CreateMemberDto } from '../application/dtos/create-member.dto';
import { SearchMembersDto } from '../application/dtos/search-members.dto';
import { SearchMembersUseCase } from '../application/use-cases/search-members.use-case';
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
  constructor(
    private readonly createMember: CreateMemberUseCase,
    private readonly getMemberRecord: GetMemberRecordUseCase,
    private readonly searchMembers: SearchMembersUseCase,
  ) {}

  @Get(':memberId')
  @Header('Cache-Control', 'no-store')
  get(
    @Param('organizationId', new ParseUUIDPipe()) organizationId: string,
    @Param('memberId', new ParseUUIDPipe()) memberId: string,
    @Headers('authorization') authorization: string | undefined,
  ) {
    return this.getMemberRecord.execute({ organizationId, memberId, authorization });
  }

  @QueryMethod('search')
  @HttpCode(HttpStatus.OK)
  @Header('Cache-Control', 'no-store')
  search(
    @Param('organizationId', new ParseUUIDPipe()) organizationId: string,
    @Headers('authorization') authorization: string | undefined,
    @Body(validateMember) { name, page, pageSize }: SearchMembersDto,
  ) {
    return this.searchMembers.execute({ organizationId, authorization, name, page, pageSize });
  }

  @Post()
  create(
    @Param('organizationId', new ParseUUIDPipe()) organizationId: string,
    @Headers('authorization') authorization: string | undefined,
    @Body(validateMember) { name, email, phone }: CreateMemberDto,
  ) {
    return this.createMember.execute({ organizationId, authorization, name, email, phone });
  }
}
