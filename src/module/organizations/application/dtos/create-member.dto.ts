import { Transform, type TransformFnParams } from 'class-transformer';
import { IsEmail, IsNotEmpty, IsString, Matches, MaxLength } from 'class-validator';

function trimText({ value }: TransformFnParams): unknown {
  return typeof value === 'string' ? value.trim() : value;
}

// Accept formatted numbers without selecting a country or rewriting the number.
const phoneFormat = /^\+?(?=(?:[^0-9]*[0-9]){7,15}[^0-9]*$)(?:[0-9 ()-]|\.)+$/u;

export class CreateMemberDto {
  @Transform(trimText)
  @IsString()
  @IsNotEmpty()
  @Matches(/^[^\x00]+$/u)
  @MaxLength(200)
  name!: string;

  @Transform(trimText)
  @IsEmail()
  @MaxLength(254)
  email!: string;

  @Transform(trimText)
  @IsString()
  @Matches(phoneFormat)
  @MaxLength(40)
  phone!: string;
}
