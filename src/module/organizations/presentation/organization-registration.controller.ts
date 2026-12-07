import { RegistrationState } from '../domain/entities/organization-registration.entity';
import { OrganizationDetailsInputCommand } from '../application/dtos/organization-details-input.dto';
import { OrganizationRegistrationInputDto } from '../application/dtos/organization-registration-input.dto';
import {
  Body,
  Controller,
  Get,
  Headers,
  HttpStatus,
  Inject,
  Param,
  Post,
  Put,
  Res,
  UseInterceptors,
} from '@nestjs/common';
import { RegistrationResponseInterceptor } from './interceptors/registration-response.interceptor';
import { registrationBodyValidation } from './pipes/registration-body-validation.pipe';
import { SubmitOrganizationRegistrationRequestUseCase } from '../application/use-cases/submit-organization-registration-request.use-case';
import { ViewOrganizationRegistrationRequestUseCase } from '../application/use-cases/view-organization-registration-request.use-case';
import { CorrectOrganizationRegistrationDetailsUseCase } from '../application/use-cases/correct-organization-registration-details.use-case';

@Controller('organization-registrations')
@UseInterceptors(RegistrationResponseInterceptor)
export class OrganizationRegistrationController {
  constructor(
    @Inject(SubmitOrganizationRegistrationRequestUseCase) private readonly submitRegistrationRequest: SubmitOrganizationRegistrationRequestUseCase,
    @Inject(ViewOrganizationRegistrationRequestUseCase) private readonly viewRegistrationRequest: ViewOrganizationRegistrationRequestUseCase,
    @Inject(CorrectOrganizationRegistrationDetailsUseCase) private readonly correctRegistrationDetails: CorrectOrganizationRegistrationDetailsUseCase,
  ) {}

  @Post()
  async create(
    @Headers('authorization') authorization: string | null,
    @Headers('idempotency-key') key: string | null,
    @Body(registrationBodyValidation) body: OrganizationRegistrationInputDto,
    @Res({ passthrough: true }) response: { status(code: number): void; setHeader(name: string, value: string): void },
  ) {
    const { created, registration } = await this.submitRegistrationRequest.execute({
      ...(authorization && { authorization }),
      ...(key && { idempotencyKey: key }),
      input: body,
    });
    response.status(created ? HttpStatus.CREATED : HttpStatus.OK);
    if (created && registration.state === RegistrationState.Pending) {
      response.setHeader('Location', `/api/v1/organization-registrations/${registration.organizationId}`);
    }
    return registration;
  }

  @Get(':organizationId')
  get(
    @Param('organizationId') organizationId: string,
    @Headers('authorization') authorizationHeader?: string,
  ) {
    return this.viewRegistrationRequest.execute(organizationId, authorizationHeader);
  }

  @Put(':organizationId')
  replace(
    @Headers('authorization') authorization: string | null,
    @Param('organizationId') id: string,
    @Body(registrationBodyValidation) body: OrganizationDetailsInputCommand,
  ) {
    return this.correctRegistrationDetails.execute({
      organizationId: id,
      input: body,
      ...(authorization && { authorization }),
    });
  }
}
