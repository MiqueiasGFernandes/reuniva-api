import { Transform } from 'class-transformer';
import { IsInt, IsNotEmpty, IsString, Matches, Max, MaxLength, Min, ValidateIf } from 'class-validator';
import { MEMBER_NAME_PATTERN } from '../../domain/constants/member-record-patterns';
import {
  MAX_MEMBER_SEARCH_PAGE,
  MAX_MEMBER_SEARCH_PAGE_SIZE,
  MIN_MEMBER_SEARCH_PAGE,
  MIN_MEMBER_SEARCH_PAGE_SIZE,
} from '../../domain/constants/member-search-pagination';

export class SearchMembersDto {
  @Transform(({ value }) => typeof value === 'string' ? value.trim() : value)
  @IsString()
  @IsNotEmpty()
  @Matches(MEMBER_NAME_PATTERN)
  @MaxLength(200)
  name!: string;

  @ValidateIf(({ page }) => page !== undefined)
  @IsInt()
  @Min(MIN_MEMBER_SEARCH_PAGE)
  @Max(MAX_MEMBER_SEARCH_PAGE)
  page?: number;

  @ValidateIf(({ pageSize }) => pageSize !== undefined)
  @IsInt()
  @Min(MIN_MEMBER_SEARCH_PAGE_SIZE)
  @Max(MAX_MEMBER_SEARCH_PAGE_SIZE)
  pageSize?: number;
}
