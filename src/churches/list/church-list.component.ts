import { ChangeDetectionStrategy, Component, OnInit, computed, inject, signal } from '@angular/core';
import { DecimalPipe } from '@angular/common';
import { Router, RouterLink, ActivatedRoute } from '@angular/router';
import {
  ButtonGhostDirective,
  CardDirective,
  PageContainerDirective,
  PageSectionDirective,
} from '@crgolden/modules/primitives';
import { SearchContextService } from '../../shared/search-context.service';
import { SeoService } from '../../shared/seo.service';
import { PAGE_TITLES, pageTitle } from '../../shared/page-title';
import { CHURCHES_URL, ROUTE_DATA_KEYS } from '../../app/app-paths';
import { ChurchMapComponent } from '../map/church-map.component';
import { SearchPagedResult, WORSHIP_STYLES } from '../../shared/models';
import { DEFAULT_PAGE_SIZE, SEARCH_PARAM_NAMES } from '../../shared/directory-api';
import { ARIA_ROLES } from '../../shared/aria-roles';
import { churchDistanceId, churchNameId, pageNumberId } from './church-list-ids';
import { ENVIRONMENT } from '../../environments/environment';

export const CHURCH_LIST_VIEWS = {
  grid: 'grid',
  list: 'list',
  map: 'map',
} as const;

type ViewMode = (typeof CHURCH_LIST_VIEWS)[keyof typeof CHURCH_LIST_VIEWS];

export const CHURCH_LIST_VIEW_PARAMETER = 'view';

export const CHURCH_LIST_SORTS = {
  relevance: 'relevance',
  name: 'name',
  distance: 'distance',
} as const;

const PAGES_EACH_SIDE = 2;

export const PAGE_WINDOW = PAGES_EACH_SIDE * 2 + 1;

export function pageLinkLabel(page: number): string {
  return `Page ${page}`;
}

const KEEP_QUERY_PARAMETERS = 'merge';

const PAGE_DESCRIPTION =
  'Search thousands of U.S. churches by location, worship style, denomination, and more.';

const LOAD_RESULTS_FAILED = 'Failed to load results. Please try again.';

const TEMPLATE_URL = './church-list.component.html';

@Component({
  selector: 'app-church-list',
  imports: [
    RouterLink,
    DecimalPipe,
    ChurchMapComponent,
    ButtonGhostDirective,
    CardDirective,
    PageContainerDirective,
    PageSectionDirective,
  ],
  templateUrl: TEMPLATE_URL,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class ChurchListComponent implements OnInit {
  protected readonly ariaRoles = ARIA_ROLES;

  private readonly route = inject(ActivatedRoute);
  private readonly router = inject(Router);
  private readonly searchContext = inject(SearchContextService);
  private readonly seo = inject(SeoService);

  public readonly results = signal<SearchPagedResult | null>(null);
  protected readonly error = signal<string | null>(null);
  public readonly page = signal(1);
  public readonly pageSize = signal(DEFAULT_PAGE_SIZE);
  protected readonly sort = signal<string | null>(null);
  public readonly q = signal<string | null>(null);
  protected readonly hasGeo = signal(false);
  protected readonly worshipStyles = WORSHIP_STYLES;
  protected readonly views = CHURCH_LIST_VIEWS;
  protected readonly sorts = CHURCH_LIST_SORTS;
  protected readonly pageSizeOptions = ENVIRONMENT.pageSizeOptions;
  protected readonly pageLinkLabel = pageLinkLabel;
  protected readonly churchNameId = churchNameId;
  protected readonly churchDistanceId = churchDistanceId;
  protected readonly pageNumberId = pageNumberId;
  public readonly view = signal<ViewMode>(CHURCH_LIST_VIEWS.grid);

  protected readonly servedPage = computed(() => this.results()?.page ?? this.page());

  protected readonly servedPageSize = computed(() => this.results()?.pageSize ?? this.pageSize());

  protected readonly renderedCount = computed(() => this.results()?.items.length ?? 0);

  public readonly totalPages = computed(() =>
    Math.max(1, Math.ceil((this.results()?.totalCount ?? 0) / this.servedPageSize())),
  );

  public readonly showingFrom = computed(() =>
    this.renderedCount() === 0 ? 0 : ((this.servedPage() - 1) * this.servedPageSize()) + 1,
  );

  public readonly showingTo = computed(() =>
    this.renderedCount() === 0 ? 0 : this.showingFrom() + this.renderedCount() - 1,
  );

  protected readonly pageIsPastTheEnd = computed(() =>
    (this.results()?.totalCount ?? 0) > 0 && this.renderedCount() === 0,
  );

  public readonly pageWindow = computed(() => {
    const total = this.totalPages();
    const current = Math.min(Math.max(1, this.servedPage()), total);
    let start = Math.max(1, current - PAGES_EACH_SIDE);
    const end = Math.min(total, start + PAGE_WINDOW - 1);
    start = Math.max(1, end - PAGE_WINDOW + 1);
    const pages: number[] = [];
    for (let p = start; p <= end; p++) {
      pages.push(p);
    }
    return pages;
  });

  public worshipStyleLabel(value: number): string | undefined {
    return this.worshipStyles.find(s => s.value === value)?.label;
  }

  public changePageSize(size: number): void {
    void this.router.navigate([], {
      relativeTo: this.route,
      queryParamsHandling: KEEP_QUERY_PARAMETERS,
      queryParams: { [SEARCH_PARAM_NAMES.pageSize]: size, [SEARCH_PARAM_NAMES.page]: 1 },
    });
  }

  protected viewQuery(view: ViewMode): Record<string, ViewMode> {
    return { [CHURCH_LIST_VIEW_PARAMETER]: view };
  }

  public changeSort(value: string): void {
    void this.router.navigate([], {
      relativeTo: this.route,
      queryParamsHandling: KEEP_QUERY_PARAMETERS,
      queryParams: { [SEARCH_PARAM_NAMES.sort]: value, [SEARCH_PARAM_NAMES.page]: 1 },
    });
  }

  ngOnInit(): void {
    this.seo.setPage(
      pageTitle(PAGE_TITLES.browseChurches),
      PAGE_DESCRIPTION,
      CHURCHES_URL,
    );
    this.route.queryParams.subscribe(params => {
      this.searchContext.remember(params);
      this.page.set(+(params[SEARCH_PARAM_NAMES.page] ?? 1));
      this.pageSize.set(+(params[SEARCH_PARAM_NAMES.pageSize] ?? DEFAULT_PAGE_SIZE));
      const sort: unknown = params[SEARCH_PARAM_NAMES.sort];
      const q: unknown = params[SEARCH_PARAM_NAMES.q];
      this.sort.set(typeof sort === 'string' ? sort : null);
      this.q.set(typeof q === 'string' ? q : null);
      this.hasGeo.set(params[SEARCH_PARAM_NAMES.lat] != null && params[SEARCH_PARAM_NAMES.lng] != null);
      this.view.set(String(params[CHURCH_LIST_VIEW_PARAMETER] ?? CHURCH_LIST_VIEWS.grid) as ViewMode);
    });
    this.route.data.subscribe(data => {
      const resolved = (data[ROUTE_DATA_KEYS.results] ?? null) as SearchPagedResult | null;
      this.error.set(resolved === null ? LOAD_RESULTS_FAILED : null);
      this.results.set(resolved);
    });
  }

}
