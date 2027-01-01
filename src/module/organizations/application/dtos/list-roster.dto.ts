import { Transform } from 'class-transformer';
import { IsIn, IsInt, Max, Min, ValidateIf } from 'class-validator';
import {
  MAX_MEMBER_SEARCH_PAGE,
  MAX_MEMBER_SEARCH_PAGE_SIZE,
  MIN_MEMBER_SEARCH_PAGE,
  MIN_MEMBER_SEARCH_PAGE_SIZE,
} from '../../domain/constants/member-search-pagination';

import { ROSTER_ORDERS, ROSTER_SORT_FIELDS, type RosterOrder, type RosterSortField } from '../../domain/repositories/member-record.repository';

const UNSIGNED_INTEGER_PATTERN = /^\d+$/;

function parseIntegerQuery({ value }: { value: unknown }): unknown {
  return typeof value === 'string' && UNSIGNED_INTEGER_PATTERN.test(value) ? Number(value) : value;
}

export class ListRosterDto {
  @Transform(parseIntegerQuery)
  @ValidateIf((_, value) => value != null)
  @IsInt()
  @Min(MIN_MEMBER_SEARCH_PAGE)
  @Max(MAX_MEMBER_SEARCH_PAGE)
  page?: number;

  @Transform(parseIntegerQuery)
  @ValidateIf((_, value) => value != null)
  @IsInt()
  @Min(MIN_MEMBER_SEARCH_PAGE_SIZE)
  @Max(MAX_MEMBER_SEARCH_PAGE_SIZE)
  pageSize?: number;

  @ValidateIf((_, value) => value != null)
  @IsIn(ROSTER_ORDERS)
  order?: RosterOrder;

  @ValidateIf((_, value) => value != null)
  @IsIn(ROSTER_SORT_FIELDS)
  sortBy?: RosterSortField;
}
