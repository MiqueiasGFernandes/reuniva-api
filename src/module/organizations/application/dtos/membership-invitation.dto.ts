import { ArrayNotEmpty, ArrayUnique, IsArray, IsEmail, IsEnum, IsString, Matches } from 'class-validator';
import { RosterCapability } from '../../domain/use-cases/roster-access.commands';

export class IssueMembershipInvitationDto {
  @IsEmail()
  email!: string;

  @IsArray()
  @ArrayNotEmpty()
  @ArrayUnique()
  @IsEnum(RosterCapability, { each: true })
  permissions!: RosterCapability[];
}

export class MembershipInvitationTokenDto {
  @IsString()
  @Matches(/^[A-Za-z0-9_-]{43}$/)
  token!: string;
}
