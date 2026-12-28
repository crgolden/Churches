import { inject } from '@angular/core';
import { ActivatedRouteSnapshot, ResolveFn } from '@angular/router';
import { catchError, Observable, of } from 'rxjs';
import { ChurchApiService } from '../../shared/church.service';
import { SearchPagedResult, SearchParams } from '../../shared/models';
import { DEFAULT_PAGE_SIZE, FIRST_PAGE, SEARCH_PARAM_NAMES } from '../../shared/directory-api';

const TRUE_PARAMETER_VALUE = 'true';

function omitBlank(value: string | undefined): string | undefined {
  return value?.trim() ? value : undefined;
}

function numberOrUndefined(value: string | undefined): number | undefined {
  return value ? +value : undefined;
}

export function searchParamsFrom(params: Record<string, string | undefined>): SearchParams {
  const wheelchairAccessible = params[SEARCH_PARAM_NAMES.wheelchairAccessible];
  return {
    q: params[SEARCH_PARAM_NAMES.q],
    state: params[SEARCH_PARAM_NAMES.state],
    lat: numberOrUndefined(params[SEARCH_PARAM_NAMES.lat]),
    lng: numberOrUndefined(params[SEARCH_PARAM_NAMES.lng]),
    radiusMiles: numberOrUndefined(params[SEARCH_PARAM_NAMES.radiusMiles]),
    denominationId: omitBlank(params[SEARCH_PARAM_NAMES.denominationId]),
    worshipStyle: numberOrUndefined(params[SEARCH_PARAM_NAMES.worshipStyle]),
    wheelchairAccessible: wheelchairAccessible != null ? wheelchairAccessible === TRUE_PARAMETER_VALUE : undefined,
    dayOfWeek: numberOrUndefined(params[SEARCH_PARAM_NAMES.dayOfWeek]),
    startTimeAfter: omitBlank(params[SEARCH_PARAM_NAMES.startTimeAfter]),
    startTimeBefore: omitBlank(params[SEARCH_PARAM_NAMES.startTimeBefore]),
    sort: omitBlank(params[SEARCH_PARAM_NAMES.sort]),
    page: +(params[SEARCH_PARAM_NAMES.page] ?? FIRST_PAGE),
    pageSize: +(params[SEARCH_PARAM_NAMES.pageSize] ?? DEFAULT_PAGE_SIZE),
  };
}

export const churchListResolver: ResolveFn<SearchPagedResult | null> = (
  route: ActivatedRouteSnapshot,
): Observable<SearchPagedResult | null> =>
  inject(ChurchApiService)
    .search(searchParamsFrom(route.queryParams))
    .pipe(catchError(() => of(null)));
