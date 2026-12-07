import { IsString } from 'class-validator';
import type { OrganizationDetailsInput } from '../../domain/use-cases/organization-registration.commands';

export class OrganizationDetailsInputCommand implements OrganizationDetailsInput {
  @IsString()
  name!: string;

  @IsString()
  municipality!: string;

  @IsString()
  stateCode!: string;

  @IsString()
  email!: string;

  @IsString()
  phone!: string;
}
