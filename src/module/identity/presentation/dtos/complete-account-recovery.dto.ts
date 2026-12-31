import { IsString, Length, Matches } from 'class-validator';
import { ACCOUNT_RECOVERY_TOKEN_PATTERN } from '../../domain/constants/account-recovery-patterns';

export class CompleteAccountRecoveryDto {
  @IsString()
  @Matches(ACCOUNT_RECOVERY_TOKEN_PATTERN)
  token!: string;

  @IsString()
  @Length(12, 128)
  newPassword!: string;
}
