import {
  Controller,
  Get,
  Headers,
  Param,
  ParseUUIDPipe,
} from '@nestjs/common';
import { ViewFirstAdministratorAuditUseCase } from '../application/use-cases/view-first-administrator-audit.use-case';

@Controller('organizations/:organizationId/first-administrator/audit')
export class FirstAdministratorAuditController {
  constructor(private readonly view: ViewFirstAdministratorAuditUseCase) {}

  @Get()
  async get(
    @Param('organizationId', new ParseUUIDPipe()) organizationId: string,
    @Headers('authorization') authorization?: string,
  ) {
    const event = await this.view.execute({ organizationId, authorization });
    return { ...event, occurredAt: new Date(event.occurredAt).toISOString() };
  }
}
