import { TestBed } from '@angular/core/testing';
import { ActivatedRouteSnapshot } from '@angular/router';
import { Observable, of, throwError } from 'rxjs';
import { newBlankText, newCount, newText } from '@crgolden/modules/testing';
import { churchListResolver, searchParamsFrom } from './church-list.resolver';
import { DEFAULT_PAGE_SIZE, FIRST_PAGE, SEARCH_PARAM_NAMES } from '../../shared/directory-api';
import { ChurchApiService } from '../../shared/church.service';
import { SearchPagedResult } from '../../shared/models';

const NO_RESULTS = 0;

const RESULTS = { items: [], totalCount: NO_RESULTS, page: FIRST_PAGE, pageSize: DEFAULT_PAGE_SIZE } as SearchPagedResult;

function run(
  api: Partial<ChurchApiService>,
  queryParams: Record<string, string>,
): Promise<SearchPagedResult | null> {
  TestBed.resetTestingModule();
  TestBed.configureTestingModule({ providers: [{ provide: ChurchApiService, useValue: api }] });

  const route = { queryParams } as unknown as ActivatedRouteSnapshot;

  return new Promise((resolvePromise) => {
    TestBed.runInInjectionContext(() => {
      (churchListResolver(route, {} as never) as Observable<SearchPagedResult | null>).subscribe(
        resolvePromise,
      );
    });
  });
}

describe('searchParamsFrom', () => {
  it('defaults the page and page size when the URL carries neither', () => {
    const params = searchParamsFrom({});

    expect(params.page).toBe(FIRST_PAGE);
    expect(params.pageSize).toBe(DEFAULT_PAGE_SIZE);
  });

  it('takes the page and page size from the URL, so a deep link lands where it says', () => {
    const requestedPage = newCount();
    const requestedPageSize = newCount();

    const params = searchParamsFrom({
      [SEARCH_PARAM_NAMES.page]: String(requestedPage),
      [SEARCH_PARAM_NAMES.pageSize]: String(requestedPageSize),
    });

    expect(params.page).toBe(requestedPage);
    expect(params.pageSize).toBe(requestedPageSize);
  });

  it('sends nothing for a filter the reader cleared, exactly as for one never set', () => {
    const cleared = searchParamsFrom({ denominationId: newBlankText(), sort: newBlankText(), startTimeAfter: newBlankText() });
    const neverSet = searchParamsFrom({});

    expect(cleared.denominationId).toBeUndefined();
    expect(cleared.sort).toBeUndefined();
    expect(cleared.startTimeAfter).toBeUndefined();
    expect(neverSet.denominationId).toBeUndefined();
    expect(neverSet.sort).toBeUndefined();
    expect(neverSet.startTimeAfter).toBeUndefined();
  });

  it('reads the accessibility filter as a boolean, including its false case', () => {
    expect(searchParamsFrom({ wheelchairAccessible: String(true) }).wheelchairAccessible).toBe(true);
    expect(searchParamsFrom({ wheelchairAccessible: String(false) }).wheelchairAccessible).toBe(false);
    expect(searchParamsFrom({}).wheelchairAccessible).toBeUndefined();
  });
});

describe('churchListResolver', () => {
  it('resolves the page the query parameters describe', async () => {
    const result = await run({ search: () => of(RESULTS) }, { [SEARCH_PARAM_NAMES.page]: String(newCount()) });

    expect(result).toBe(RESULTS);
  });

  it('passes the query parameters through to the api', async () => {
    const requestedPage = newCount();
    const keyword = crypto.randomUUID();
    let received: Record<string, unknown> | null = null;

    await run(
      {
        search: (params: Record<string, unknown>) => {
          received = params;
          return of(RESULTS);
        },
      },
      { [SEARCH_PARAM_NAMES.page]: String(requestedPage), [SEARCH_PARAM_NAMES.q]: keyword },
    );

    expect(received).not.toBeNull();
    expect((received as unknown as Record<string, unknown>)[SEARCH_PARAM_NAMES.page]).toBe(requestedPage);
    expect((received as unknown as Record<string, unknown>)[SEARCH_PARAM_NAMES.q]).toBe(keyword);
  });

  it('degrades to null so the route still activates and the page can say so', async () => {
    const result = await run({ search: () => throwError(() => new Error(newText())) }, {});

    expect(result).toBeNull();
  });
});
