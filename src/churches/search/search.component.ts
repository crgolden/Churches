import { ChangeDetectionStrategy, Component, OnInit, computed, inject, signal } from '@angular/core';
import { DecimalPipe } from '@angular/common';
import { ActivatedRoute, Router } from '@angular/router';
import {
  ButtonPrimaryDirective,
  ButtonSecondaryDirective,
  CardDirective,
  PageContainerDirective,
} from '@crgolden/modules/primitives';
import { SeoService } from '../../shared/seo.service';
import { PAGE_TITLES, pageTitle } from '../../shared/page-title';
import { CHURCHES_URL, HOME_URL, ROUTE_DATA_KEYS } from '../../app/app-paths';
import { DAYS_OF_WEEK, Denomination, US_STATES, WORSHIP_STYLES } from '../../shared/models';
import { SEARCH_PARAM_NAMES } from '../../shared/directory-api';
import { ARIA_ROLES } from '../../shared/aria-roles';

const LOCATION_TIMEOUT_MS = 10_000;

export const LOCATION_UNAVAILABLE_MESSAGE = 'Location isn’t available in this browser — try searching by city or state.';

export const LOCATION_FAILED_MESSAGE = 'Couldn’t get your location — try searching by city or state.';

const NEARBY_RESULTS_NOTE = 'Using your location for nearby results';

const PAGE_DESCRIPTION =
  'Discover congregations across the United States. Search by location, worship style, denomination, and more.';

const TEMPLATE_URL = './search.component.html';

@Component({
  selector: 'app-search',
  imports: [DecimalPipe, ButtonPrimaryDirective, ButtonSecondaryDirective, CardDirective, PageContainerDirective],
  templateUrl: TEMPLATE_URL,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class SearchComponent implements OnInit {
  protected readonly ariaRoles = ARIA_ROLES;

  private readonly router = inject(Router);
  private readonly route = inject(ActivatedRoute);
  private readonly seo = inject(SeoService);

  public readonly keyword = signal<string | null>(null);
  public readonly state = signal<string | null>(null);
  public readonly worshipStyle = signal<number | null>(null);
  public readonly denominationId = signal<string | null>(null);
  public readonly wheelchairAccessible = signal<boolean | null>(null);
  public readonly dayOfWeek = signal<number | null>(null);
  public readonly startTimeAfter = signal<string | null>(null);
  public readonly startTimeBefore = signal<string | null>(null);
  public readonly lat = signal<number | null>(null);
  public readonly lng = signal<number | null>(null);
  public readonly locating = signal(false);
  public readonly locationError = signal<string | null>(null);
  public readonly stateError = signal<string | null>(null);
  protected readonly worshipStyles = WORSHIP_STYLES;
  protected readonly daysOfWeek = DAYS_OF_WEEK;
  protected readonly usStates = US_STATES;
  protected readonly denominations = signal<Denomination[]>(
    (this.route.snapshot.data[ROUTE_DATA_KEYS.denominations] ?? []) as Denomination[],
  );

  public readonly churchCount = signal<number | null>(
    (this.route.snapshot.data[ROUTE_DATA_KEYS.churchCount] ?? null) as number | null,
  );

  protected readonly locationNote = computed(() =>
    this.lat() === null || this.locationError() !== null
      ? null
      : NEARBY_RESULTS_NOTE,
  );

  ngOnInit(): void {
    this.seo.setPage(
      pageTitle(PAGE_TITLES.findAChurch),
      PAGE_DESCRIPTION,
      HOME_URL,
    );
  }

  public resolveStateCode(raw: string): string | null {
    const value = raw.trim();
    if (!value) return null;
    const upper = value.toUpperCase();
    const byCode = US_STATES.find(s => s.code === upper);
    if (byCode) return byCode.code;
    const byName = US_STATES.find(s => s.name.toLowerCase() === value.toLowerCase());
    return byName ? byName.code : null;
  }

  public commitState(raw: string): void {
    const resolved = this.resolveStateCode(raw);
    this.state.set(resolved ?? raw.trim());
    this.stateError.set(resolved === null && raw.trim() ? this.unknownStateMessage(raw.trim()) : null);
  }

  public useLocation(): void {
    this.locationError.set(null);
    if (!navigator.geolocation) {
      this.locationError.set(LOCATION_UNAVAILABLE_MESSAGE);
      return;
    }
    this.locating.set(true);
    navigator.geolocation.getCurrentPosition(
      pos => {
        this.lat.set(pos.coords.latitude);
        this.lng.set(pos.coords.longitude);
        this.locating.set(false);
      },
      () => {
        this.locating.set(false);
        this.locationError.set(LOCATION_FAILED_MESSAGE);
      },
      { timeout: LOCATION_TIMEOUT_MS }
    );
  }

  public search(): void {
    const typedState = this.state()?.trim();
    const st = typedState ? this.resolveStateCode(typedState) : null;
    if (typedState && st === null) {
      this.stateError.set(this.unknownStateMessage(typedState));
      return;
    }

    this.stateError.set(null);
    const params: Record<string, string> = {};
    const kw = this.keyword()?.trim();
    if (kw) params[SEARCH_PARAM_NAMES.q] = kw;
    if (st) params[SEARCH_PARAM_NAMES.state] = st;
    const ws = this.worshipStyle();
    if (ws != null) params[SEARCH_PARAM_NAMES.worshipStyle] = String(ws);
    const dId = this.denominationId();
    if (dId) params[SEARCH_PARAM_NAMES.denominationId] = dId;
    const wa = this.wheelchairAccessible();
    if (wa != null) params[SEARCH_PARAM_NAMES.wheelchairAccessible] = String(wa);
    const dow = this.dayOfWeek();
    if (dow != null) params[SEARCH_PARAM_NAMES.dayOfWeek] = String(dow);
    const sta = this.startTimeAfter();
    if (sta) params[SEARCH_PARAM_NAMES.startTimeAfter] = sta;
    const stb = this.startTimeBefore();
    if (stb) params[SEARCH_PARAM_NAMES.startTimeBefore] = stb;
    const lat = this.lat();
    const lng = this.lng();
    if (lat != null && lng != null) {
      params[SEARCH_PARAM_NAMES.lat] = String(lat);
      params[SEARCH_PARAM_NAMES.lng] = String(lng);
    }
    void this.router.navigate([CHURCHES_URL], { queryParams: params });
  }

  private unknownStateMessage(typed: string): string {
    return `“${typed}” isn’t a U.S. state — pick one from the list, or leave it blank to search everywhere.`;
  }
}
