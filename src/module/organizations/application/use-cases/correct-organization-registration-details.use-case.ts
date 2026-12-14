import { OrganizationDetailsResult } from '../../domain/value-objects/organization-details';
import { Inject, Injectable } from '@nestjs/common';
import {
  REGISTRATION_REPOSITORY,
  type OrganizationRegistrationRepository,
} from '../../domain/repositories/organization-registration.repository';
import type { CorrectOrganizationRegistrationDetailsCommand } from '../../domain/use-cases/organization-registration.commands';
import { OrganizationDetailsMapper } from '../mappers/organization-details.mapper';
import { InvalidRegistration } from '../exceptions/invalid-registration';
import { RegistrationError } from '../../domain/exceptions/registration-error';
import { AccessOrganizationRegistrationUseCase } from './access-organization-registration.use-case';
import type { ICorrectOrganizationRegistrationDetailsUseCase } from '../../domain/use-cases/correct-organization-registration-details.use-case';
import { APPLICATION_LOGGER, type IApplicationLoggerPort } from '../../../../application/ports/logger.port';

@Injectable()
export class CorrectOrganizationRegistrationDetailsUseCase implements ICorrectOrganizationRegistrationDetailsUseCase {
  constructor(
    @Inject(REGISTRATION_REPOSITORY) private readonly repository: OrganizationRegistrationRepository,
    private readonly organizationDetailsMapper: OrganizationDetailsMapper,
    private readonly accessRegistration: AccessOrganizationRegistrationUseCase,
    @Inject(APPLICATION_LOGGER) private readonly logger: IApplicationLoggerPort,
  ) {}

  async execute({ organizationId, input, authorization }: CorrectOrganizationRegistrationDetailsCommand) {
    const details = await this.accessRegistration.execute(organizationId, async (transaction, registration) => {
      if (!registration.hasPendingDetails()) {
        throw new RegistrationError('REGISTRATION_ALREADY_COMPLETED');
      }
      const result = this.organizationDetailsMapper.toDomain(input);
      switch (result.kind) {
        case OrganizationDetailsResult.Invalid:
          throw new InvalidRegistration(result.fields);
        case OrganizationDetailsResult.Valid: {
          const updated = await this.repository.replace(transaction, registration, result.details);
          return updated.publicDetails();
        }
        default: {
          const unhandled: never = result;
          return unhandled;
        }
      }
    }, authorization);
    this.logger.log({ context: CorrectOrganizationRegistrationDetailsUseCase.name, event: 'registration_details_corrected', message: 'Dados da solicitação de cadastro corrigidos.' });
    return details;
  }
}
