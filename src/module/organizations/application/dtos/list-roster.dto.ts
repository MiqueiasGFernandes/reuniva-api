import { Transform } from 'class-transformer';
import { IsInt, Max, Min, ValidateIf } from 'class-validator';
import {
  MAX_MEMBER_SEARCH_PAGE,
  MAX_MEMBER_SEARCH_PAGE_SIZE,
  MIN_MEMBER_SEARCH_PAGE,
  MIN_MEMBER_SEARCH_PAGE_SIZE,
} from '../../domain/constants/member-search-pagination';

export class ListRosterDto {
  @Transform(({ value }) => typeof value === 'string' && /^\d+$/.test(value) ? Number(value) : value)
  @ValidateIf(({ page }) => page !== undefined)
  @IsInt()
  @Min(MIN_MEMBER_SEARCH_PAGE)
  @Max(MAX_MEMBER_SEARCH_PAGE)
  page?: number;

  @Transform(({ value }) => typeof value === 'string' && /^\d+$/.test(value) ? Number(value) : value)
  @ValidateIf(({ pageSize }) => pageSize !== undefined)
  @IsInt()
  @Min(MIN_MEMBER_SEARCH_PAGE_SIZE)
  @Max(MAX_MEMBER_SEARCH_PAGE_SIZE)
  pageSize?: number;
}
