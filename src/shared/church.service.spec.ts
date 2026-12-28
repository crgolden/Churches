import { TestBed } from '@angular/core/testing';
import { provideHttpClient, withXhr } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { newCount, newLatitude, newLongitude, newMemberOf, newText } from '@crgolden/modules/testing';
import { firstValueFrom } from 'rxjs';
import { ChurchApiService } from './church.service';
import { DEFAULT_PAGE_SIZE, DIRECTORY_API, FIRST_PAGE, SEARCH_PARAM_NAMES } from './directory-api';
import { DAYS_OF_WEEK, WORSHIP_STYLES, type Denomination } from './models';
import { HTTP_METHODS } from '../bff/http-headers';

const NO_RESULTS = 0;

const OPTIONAL_SEARCH_PARAMS = [
  SEARCH_PARAM_NAMES.q,
  SEARCH_PARAM_NAMES.lat,
  SEARCH_PARAM_NAMES.lng,
  SEARCH_PARAM_NAMES.radiusMiles,
  SEARCH_PARAM_NAMES.state,
  SEARCH_PARAM_NAMES.denominationId,
  SEARCH_PARAM_NAMES.worshipStyle,
  SEARCH_PARAM_NAMES.wheelchairAccessible,
  SEARCH_PARAM_NAMES.dayOfWeek,
  SEARCH_PARAM_NAMES.startTimeBefore,
  SEARCH_PARAM_NAMES.startTimeAfter,
];

describe('ChurchApiService', () => {
  let service: ChurchApiService;
  let controller: HttpTestingController;

  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [ChurchApiService, provideHttpClient(withXhr()), provideHttpClientTesting()],
    });
    service = TestBed.inject(ChurchApiService);
    controller = TestBed.inject(HttpTestingController);
  });

  afterEach(() => controller.verify());

  it('getDenominations hits the denominations route and emits its response', async () => {
    const denominations: Denomination[] = [{ id: crypto.randomUUID(), name: newText() }];
    const emitted = firstValueFrom(service.getDenominations());
    controller.expectOne(DIRECTORY_API.denominations).flush(denominations);
    expect(await emitted).toEqual(denominations);
  });

  it('getChurches hits the churches route with page params', () => {
    const page = newCount() + 1;
    const pageSize = newCount();
    service.getChurches(page, pageSize).subscribe();
    const req = controller.expectOne(r => r.url === DIRECTORY_API.churches);
    expect(req.request.params.get(SEARCH_PARAM_NAMES.page)).toBe(String(page));
    req.flush({ items: [], totalCount: NO_RESULTS, page, pageSize });
  });

  it('getChurchBySlug hits the church route for that slug and emits its response', async () => {
    const slug = crypto.randomUUID();
    const church = { id: crypto.randomUUID(), slug };
    const emitted = firstValueFrom(service.getChurchBySlug(slug));
    controller.expectOne(DIRECTORY_API.church(slug)).flush(church);
    expect(await emitted).toEqual(church);
  });

  it.each(OPTIONAL_SEARCH_PARAMS)('search with no optional params omits %s', name => {
    service.search({ page: FIRST_PAGE, pageSize: DEFAULT_PAGE_SIZE }).subscribe();
    const req = controller.expectOne(r => r.url === DIRECTORY_API.search);
    expect(req.request.params.has(name)).toBe(false);
    req.flush({ items: [], totalCount: NO_RESULTS, page: FIRST_PAGE, pageSize: DEFAULT_PAGE_SIZE });
  });

  it('search with no optional params still sends page', () => {
    const page = newCount();
    service.search({ page, pageSize: DEFAULT_PAGE_SIZE }).subscribe();
    const req = controller.expectOne(r => r.url === DIRECTORY_API.search);
    expect(req.request.params.get(SEARCH_PARAM_NAMES.page)).toBe(String(page));
    req.flush({ items: [], totalCount: NO_RESULTS, page, pageSize: DEFAULT_PAGE_SIZE });
  });

  it('search with all optional params sends all params', () => {
    const q = crypto.randomUUID();
    const lat = newLatitude();
    const lng = newLongitude();
    const radiusMiles = newCount();
    const state = crypto.randomUUID();
    const denominationId = crypto.randomUUID();
    const worshipStyle = newMemberOf(WORSHIP_STYLES).value;
    const dayOfWeek = newMemberOf(DAYS_OF_WEEK).value;
    const pageSize = newCount();
    const startTimeAfter = crypto.randomUUID();
    const startTimeBefore = crypto.randomUUID();
    service
      .search({
        q,
        lat,
        lng,
        radiusMiles,
        state,
        denominationId,
        worshipStyle,
        wheelchairAccessible: true,
        dayOfWeek,
        startTimeAfter,
        startTimeBefore,
        page: FIRST_PAGE,
        pageSize,
      })
      .subscribe();
    const req = controller.expectOne(r => r.url === DIRECTORY_API.search);
    expect(req.request.params.get(SEARCH_PARAM_NAMES.q)).toBe(q);
    expect(req.request.params.get(SEARCH_PARAM_NAMES.lat)).toBe(String(lat));
    expect(req.request.params.get(SEARCH_PARAM_NAMES.lng)).toBe(String(lng));
    expect(req.request.params.get(SEARCH_PARAM_NAMES.radiusMiles)).toBe(String(radiusMiles));
    expect(req.request.params.get(SEARCH_PARAM_NAMES.state)).toBe(state);
    expect(req.request.params.get(SEARCH_PARAM_NAMES.denominationId)).toBe(denominationId);
    expect(req.request.params.get(SEARCH_PARAM_NAMES.worshipStyle)).toBe(String(worshipStyle));
    expect(req.request.params.get(SEARCH_PARAM_NAMES.wheelchairAccessible)).toBe(String(true));
    expect(req.request.params.get(SEARCH_PARAM_NAMES.dayOfWeek)).toBe(String(dayOfWeek));
    expect(req.request.params.get(SEARCH_PARAM_NAMES.startTimeAfter)).toBe(startTimeAfter);
    expect(req.request.params.get(SEARCH_PARAM_NAMES.startTimeBefore)).toBe(startTimeBefore);
    req.flush({ items: [], totalCount: NO_RESULTS, page: FIRST_PAGE, pageSize });
  });

  it('getCorrections without status omits status param', () => {
    service.getCorrections().subscribe();
    const req = controller.expectOne(r => r.url === DIRECTORY_API.corrections);
    expect(req.request.params.has(SEARCH_PARAM_NAMES.status)).toBe(false);
    req.flush({ items: [], totalCount: NO_RESULTS, page: FIRST_PAGE, pageSize: DEFAULT_PAGE_SIZE });
  });

  it('getCorrections with status includes status param', () => {
    const status = newCount();
    service.getCorrections(status).subscribe();
    const req = controller.expectOne(r => r.url === DIRECTORY_API.corrections);
    expect(req.request.params.get(SEARCH_PARAM_NAMES.status)).toBe(String(status));
    req.flush({ items: [], totalCount: NO_RESULTS, page: FIRST_PAGE, pageSize: DEFAULT_PAGE_SIZE });
  });

  it('submitCorrection posts to the corrections route', () => {
    service.submitCorrection(crypto.randomUUID(), crypto.randomUUID(), crypto.randomUUID(), crypto.randomUUID()).subscribe();
    const req = controller.expectOne(DIRECTORY_API.corrections);
    expect(req.request.method).toBe(HTTP_METHODS.post);
    req.flush({ id: crypto.randomUUID() });
  });

  it('approveCorrection patches the approve route for that correction', () => {
    const id = crypto.randomUUID();
    service.approveCorrection(id).subscribe();
    const req = controller.expectOne(DIRECTORY_API.approveCorrection(id));
    expect(req.request.method).toBe(HTTP_METHODS.patch);
    req.flush(null);
  });

  it('rejectCorrection patches the reject route for that correction', () => {
    const id = crypto.randomUUID();
    service.rejectCorrection(id).subscribe();
    const req = controller.expectOne(DIRECTORY_API.rejectCorrection(id));
    expect(req.request.method).toBe(HTTP_METHODS.patch);
    req.flush(null);
  });
});
