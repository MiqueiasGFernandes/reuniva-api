import { Equals, IsDate, IsDefined, IsNotEmpty, IsObject, IsString, IsUUID, ValidateNested } from 'class-validator';

export class OrganizationDetailsDto {
  @IsString() @IsNotEmpty() name!: string;
  @IsString() @IsNotEmpty() municipality!: string;
  @IsString() @IsNotEmpty() stateCode!: string;
  @IsString() @IsNotEmpty() email!: string;
  @IsString() @IsNotEmpty() phone!: string;
}

export class PendingRegistrationDto {
  @Equals('pending') state!: 'pending';
  @IsUUID() organizationId!: string;
  @IsDate() expiresAt!: Date;
  @IsDefined() @IsObject() @ValidateNested() organization!: OrganizationDetailsDto;
}

export class CompletedRegistrationDto {
  @Equals('completed') state!: 'completed';
  @IsUUID() organizationId!: string;
}

export class ExpiredRegistrationDto {
  @Equals('expired') state!: 'expired';
}

export type OrganizationRegistrationDto = PendingRegistrationDto | CompletedRegistrationDto | ExpiredRegistrationDto;
