import { ArrayNotEmpty, ArrayUnique, IsArray, IsEmail, IsEnum, IsString, Matches } from 'class-validator';
import { MEMBERSHIP_INVITATION_TOKEN_PATTERN } from '../../domain/constants/membership-invitation-patterns';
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
  @Matches(MEMBERSHIP_INVITATION_TOKEN_PATTERN)
  token!: string;
}
