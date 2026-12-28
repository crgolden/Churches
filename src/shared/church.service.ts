import { Injectable, inject } from '@angular/core';
import { HttpClient, HttpParams } from '@angular/common/http';
import { Observable } from 'rxjs';
import { Campus, Church, Denomination, Ministry, PagedResult, SearchPagedResult, SearchParams, ServiceSchedule, UserCorrection } from './models';
import { DEFAULT_PAGE_SIZE, DIRECTORY_API, SEARCH_PARAM_NAMES } from './directory-api';
import { ROOT_SCOPE } from './injection-scope';

export interface ScheduleInput {
  dayOfWeek: number;
  startTime: string;
  description: string | null;
}

export interface MinistryInput {
  name: string;
  description: string | null;
}

export interface CorrectionInput {
  churchId: string;
  field: string;
  oldValue: string | null;
  newValue: string;
}

export interface CampusInput {
  name: string;
  street: string | null;
  city: string;
  state: string;
  zip: string;
  latitude: number;
  longitude: number;
}

@Injectable({ providedIn: ROOT_SCOPE })
export class ChurchApiService {
  private readonly http = inject(HttpClient);
  getDenominations(): Observable<Denomination[]> {
    return this.http.get<Denomination[]>(DIRECTORY_API.denominations);
  }

  getChurches(page = 1, pageSize = DEFAULT_PAGE_SIZE): Observable<PagedResult<Church>> {
    return this.http.get<PagedResult<Church>>(DIRECTORY_API.churches, {
      params: { page, pageSize }
    });
  }

  getChurchBySlug(slug: string): Observable<Church> {
    return this.http.get<Church>(DIRECTORY_API.church(slug));
  }

  search(params: SearchParams): Observable<SearchPagedResult> {
    let httpParams = new HttpParams();
    if (params.q) httpParams = httpParams.set(SEARCH_PARAM_NAMES.q, params.q);
    if (params.lat != null) httpParams = httpParams.set(SEARCH_PARAM_NAMES.lat, params.lat);
    if (params.lng != null) httpParams = httpParams.set(SEARCH_PARAM_NAMES.lng, params.lng);
    if (params.radiusMiles != null) httpParams = httpParams.set(SEARCH_PARAM_NAMES.radiusMiles, params.radiusMiles);
    if (params.state) httpParams = httpParams.set(SEARCH_PARAM_NAMES.state, params.state);
    if (params.denominationId) httpParams = httpParams.set(SEARCH_PARAM_NAMES.denominationId, params.denominationId);
    if (params.worshipStyle != null) httpParams = httpParams.set(SEARCH_PARAM_NAMES.worshipStyle, params.worshipStyle);
    if (params.wheelchairAccessible != null) httpParams = httpParams.set(SEARCH_PARAM_NAMES.wheelchairAccessible, params.wheelchairAccessible);
    if (params.dayOfWeek != null) httpParams = httpParams.set(SEARCH_PARAM_NAMES.dayOfWeek, params.dayOfWeek);
    if (params.startTimeBefore) httpParams = httpParams.set(SEARCH_PARAM_NAMES.startTimeBefore, params.startTimeBefore);
    if (params.startTimeAfter) httpParams = httpParams.set(SEARCH_PARAM_NAMES.startTimeAfter, params.startTimeAfter);
    if (params.sort) httpParams = httpParams.set(SEARCH_PARAM_NAMES.sort, params.sort);
    httpParams = httpParams.set(SEARCH_PARAM_NAMES.page, params.page ?? 1);
    httpParams = httpParams.set(SEARCH_PARAM_NAMES.pageSize, params.pageSize ?? DEFAULT_PAGE_SIZE);
    return this.http.get<SearchPagedResult>(DIRECTORY_API.search, { params: httpParams });
  }

  submitCorrection(churchId: string, field: string, oldValue: string | null, newValue: string): Observable<{ id: string }> {
    const body: CorrectionInput = { churchId, field, oldValue, newValue };
    return this.http.post<{ id: string }>(DIRECTORY_API.corrections, body);
  }

  getCorrections(status?: number, page = 1, pageSize = DEFAULT_PAGE_SIZE): Observable<PagedResult<UserCorrection>> {
    let params: Record<string, string | number> = { page, pageSize };
    if (status != null) params = { ...params, status };
    return this.http.get<PagedResult<UserCorrection>>(DIRECTORY_API.corrections, { params });
  }

  approveCorrection(id: string, survivingId?: string): Observable<void> {
    const params = survivingId ? { survivingId } : undefined;
    return this.http.patch<void>(DIRECTORY_API.approveCorrection(id), null, { params });
  }

  rejectCorrection(id: string): Observable<void> {
    return this.http.patch<void>(DIRECTORY_API.rejectCorrection(id), null);
  }

  createSchedule(churchId: string, input: ScheduleInput): Observable<ServiceSchedule> {
    return this.http.post<ServiceSchedule>(DIRECTORY_API.churchSchedules(churchId), input);
  }

  deleteSchedule(id: string): Observable<void> {
    return this.http.delete<void>(DIRECTORY_API.schedule(id));
  }

  createMinistry(churchId: string, input: MinistryInput): Observable<Ministry> {
    return this.http.post<Ministry>(DIRECTORY_API.churchMinistries(churchId), input);
  }

  deleteMinistry(id: string): Observable<void> {
    return this.http.delete<void>(DIRECTORY_API.ministry(id));
  }

  createCampus(churchId: string, input: CampusInput): Observable<Campus> {
    return this.http.post<Campus>(DIRECTORY_API.churchCampuses(churchId), input);
  }

  deleteCampus(id: string): Observable<void> {
    return this.http.delete<void>(DIRECTORY_API.campus(id));
  }
}
