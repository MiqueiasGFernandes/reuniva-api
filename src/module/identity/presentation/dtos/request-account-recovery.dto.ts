import { IsEmail, IsString } from 'class-validator';

export class RequestAccountRecoveryDto {
  @IsString()
  @IsEmail()
  email!: string;
}
