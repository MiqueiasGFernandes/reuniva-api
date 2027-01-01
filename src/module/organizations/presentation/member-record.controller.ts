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
  Patch,
  Post,
  Put,
  Query,
  Res,
  Delete,
  QueryMethod,
  ValidationPipe,
} from '@nestjs/common';
import { CorrectMemberRecordUseCase } from '../application/use-cases/correct-member-record.use-case';
import { CreateMemberDto } from '../application/dtos/create-member.dto';
import { SearchMembersDto } from '../application/dtos/search-members.dto';
import { ListRosterDto } from '../application/dtos/list-roster.dto';
import { SearchMembersUseCase } from '../application/use-cases/search-members.use-case';
import { ListRosterUseCase } from '../application/use-cases/list-roster.use-case';
import { RegisterRosterEntryUseCase } from '../application/use-cases/register-roster-entry.use-case';
import { RegisterRosterExitUseCase } from '../application/use-cases/register-roster-exit.use-case';
import { CreateMemberUseCase } from '../application/use-cases/create-member.use-case';

const memberValidationOptions = {
  transform: true,
  whitelist: true,
  forbidNonWhitelisted: true,
  exceptionFactory: (errors: { property: string }[]) => new HttpException({
    code: 'VALIDATION_ERROR',
    message: 'Invalid member data',
    fields: errors.map(error => error.property),
  }, HttpStatus.BAD_REQUEST),
};

const validateMember = new ValidationPipe(memberValidationOptions);
const validateCorrection = new ValidationPipe({
  ...memberValidationOptions,
  expectedType: CreateMemberDto,
  skipUndefinedProperties: true,
});

@Controller('organizations/:organizationId/members')
export class MemberRecordController {
  constructor(
    private readonly registerRosterEntry: RegisterRosterEntryUseCase,
    private readonly registerRosterExit: RegisterRosterExitUseCase,
    private readonly correctMember: CorrectMemberRecordUseCase,
    private readonly createMember: CreateMemberUseCase,
    private readonly getMemberRecord: GetMemberRecordUseCase,
    private readonly listRoster: ListRosterUseCase,
    private readonly searchMembers: SearchMembersUseCase,
  ) {}

  @Put(':memberId/roster-entry')
  @HttpCode(HttpStatus.NO_CONTENT)
  registerEntry(
    @Param('organizationId', new ParseUUIDPipe()) organizationId: string,
    @Param('memberId', new ParseUUIDPipe()) memberId: string,
    @Headers('authorization') authorization: string | undefined,
  ) {
    return this.registerRosterEntry.execute({ organizationId, memberId, authorization });
  }

  @Delete(':memberId/roster-entry')
  @HttpCode(HttpStatus.NO_CONTENT)
  registerExit(
    @Param('organizationId', new ParseUUIDPipe()) organizationId: string,
    @Param('memberId', new ParseUUIDPipe()) memberId: string,
    @Headers('authorization') authorization: string | undefined,
  ) {
    return this.registerRosterExit.execute({ organizationId, memberId, authorization });
  }

  @Get()
  @Header('Cache-Control', 'no-store')
  list(
    @Param('organizationId', new ParseUUIDPipe()) organizationId: string,
    @Headers('authorization') authorization: string | undefined,
    @Query(validateMember) { page, pageSize, order, sortBy }: ListRosterDto,
  ) {
    return this.listRoster.execute({ organizationId, authorization, page, pageSize, order, sortBy });
  }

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

  @Patch(':memberId')
  @HttpCode(HttpStatus.NO_CONTENT)
  correct(
    @Param('organizationId', new ParseUUIDPipe()) organizationId: string,
    @Param('memberId', new ParseUUIDPipe()) memberId: string,
    @Headers('authorization') authorization: string | undefined,
    @Body(validateCorrection) { name, email, phone }: Partial<CreateMemberDto>,
  ) {
    if (name === undefined && email === undefined && phone === undefined) {
      throw new HttpException({
        code: 'VALIDATION_ERROR',
        message: 'Provide at least one member field to correct',
        fields: ['name', 'email', 'phone'],
      }, HttpStatus.BAD_REQUEST);
    }
    return this.correctMember.execute({ organizationId, memberId, authorization, changes: { name, email, phone } });
  }

  @Post()
  async create(
    @Param('organizationId', new ParseUUIDPipe()) organizationId: string,
    @Headers('authorization') authorization: string | undefined,
    @Body(validateMember) { name, email, phone }: CreateMemberDto,
    @Res({ passthrough: true }) response: { setHeader(name: string, value: string): void },
  ) {
    const member = await this.createMember.execute({ organizationId, authorization, name, email, phone });
    response.setHeader('Location', `/api/v1/organizations/${organizationId}/members/${member.id}`);
    return member;
  }
}
