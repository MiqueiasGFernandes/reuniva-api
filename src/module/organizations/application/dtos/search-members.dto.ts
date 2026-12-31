import { Transform } from 'class-transformer';
import { IsInt, IsNotEmpty, IsString, Matches, Max, MaxLength, Min, ValidateIf } from 'class-validator';

export class SearchMembersDto {
  @Transform(({ value }) => typeof value === 'string' ? value.trim() : value)
  @IsString()
  @IsNotEmpty()
  @Matches(/^[^\x00]+$/u)
  @MaxLength(200)
  name!: string;

  @ValidateIf(({ page }) => page !== undefined)
  @IsInt()
  @Min(1)
  @Max(2_147_483_647)
  page?: number;
}
