import { Injectable } from '@nestjs/common';
import { OrganizationDetails } from '../../domain/value-objects/organization-details';
import type { OrganizationDetailsInput } from '../../domain/use-cases/organization-registration.commands';

@Injectable()
export class OrganizationDetailsMapper {
  toDomain(input: OrganizationDetailsInput) {
    return OrganizationDetails.create(input);
  }
}
