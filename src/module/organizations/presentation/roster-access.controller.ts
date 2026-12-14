import {
  BadRequestException,
  Body,
  Controller,
  Delete,
  Get,
  Headers,
  HttpCode,
  Param,
  ParseUUIDPipe,
  Put,
  Query,
} from '@nestjs/common';
import { GrantRosterMaintenanceUseCase } from '../application/use-cases/grant-roster-maintenance.use-case';
import { RevokeRosterMaintenanceUseCase } from '../application/use-cases/revoke-roster-maintenance.use-case';
import { ListRosterAccessAuditUseCase } from '../application/use-cases/list-roster-access-audit.use-case';

const emptyBody = {
  transform(value: unknown): void {
    if (value !== undefined && (value === null || typeof value !== 'object'
      || Array.isArray(value) || Object.keys(value).length > 0)) throw new BadRequestException();
  },
};

@Controller('organizations/:organizationId/roster-access')
export class RosterAccessController {
  constructor(
    private readonly grant: GrantRosterMaintenanceUseCase,
    private readonly revoke: RevokeRosterMaintenanceUseCase,
    private readonly listAudit: ListRosterAccessAuditUseCase,
  ) {}

  @Put(':accountId/maintenance')
  @HttpCode(204)
  grantMaintenance(
    @Param('organizationId', new ParseUUIDPipe()) organizationId: string,
    @Param('accountId', new ParseUUIDPipe()) targetAccountId: string,
    @Headers('authorization') authorization: string | undefined,
    @Body(emptyBody) body: void,
  ) {
    return this.grant.execute({ organizationId, targetAccountId, authorization });
  }

  @Delete(':accountId/maintenance')
  @HttpCode(204)
  revokeMaintenance(
    @Param('organizationId', new ParseUUIDPipe()) organizationId: string,
    @Param('accountId', new ParseUUIDPipe()) targetAccountId: string,
    @Headers('authorization') authorization: string | undefined,
    @Body(emptyBody) body: void,
  ) {
    return this.revoke.execute({ organizationId, targetAccountId, authorization });
  }

  @Get('audit')
  async audit(
    @Param('organizationId', new ParseUUIDPipe()) organizationId: string,
    @Headers('authorization') authorization: string | undefined,
    @Query('cursor') cursor: string | undefined,
  ) {
    const result = await this.listAudit.execute({ organizationId, authorization, cursor });
    return { ...result, items: result.items.map(event => ({ ...event, occurredAt: new Date(event.occurredAt).toISOString() })) };
  }
}
