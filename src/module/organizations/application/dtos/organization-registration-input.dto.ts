import { Type } from 'class-transformer';
import {
  Equals,
  IsDefined,
  IsObject,
  ValidateNested,
} from 'class-validator';
import { OrganizationDetailsInputCommand } from './organization-details-input.dto';

export class OrganizationRegistrationInputDto {
  @IsDefined()
  @IsObject()
  @ValidateNested()
  @Type(() => OrganizationDetailsInputCommand)
  organization!: OrganizationDetailsInputCommand;

  @Equals(true)
  acceptedTerms!: boolean;
}
