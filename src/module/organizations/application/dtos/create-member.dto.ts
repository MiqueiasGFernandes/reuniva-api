import { Transform, type TransformFnParams } from 'class-transformer';
import { IsEmail, IsNotEmpty, IsString, Matches, MaxLength } from 'class-validator';
import { MEMBER_NAME_PATTERN, MEMBER_PHONE_PATTERN } from '../../domain/constants/member-record-patterns';

function trimText({ value }: TransformFnParams): unknown {
  return typeof value === 'string' ? value.trim() : value;
}

export class CreateMemberDto {
  @Transform(trimText)
  @IsString()
  @IsNotEmpty()
  @Matches(MEMBER_NAME_PATTERN)
  @MaxLength(200)
  name!: string;

  @Transform(trimText)
  @IsEmail()
  @MaxLength(254)
  email!: string;

  @Transform(trimText)
  @IsString()
  @Matches(MEMBER_PHONE_PATTERN)
  @MaxLength(40)
  phone!: string;
}
