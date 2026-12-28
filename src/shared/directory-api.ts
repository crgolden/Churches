export const DIRECTORY_API_PREFIX = '/directory/api';

export const FIRST_PAGE = 1;

export const DEFAULT_PAGE_SIZE = 20;

const CHURCHES_ROUTE = '/churches';

export const DIRECTORY_ROUTES = {
  denominations: '/denominations',
  churches: CHURCHES_ROUTE,
  search: '/search',
  corrections: '/corrections',
  schedules: '/schedules',
  ministries: '/ministries',
  campuses: '/campuses',
  approve: '/approve',
  reject: '/reject',
} as const;

export function churchRoute(slugOrId: string): string {
  return `${CHURCHES_ROUTE}/${slugOrId}`;
}

export const SEARCH_PARAM_NAMES = {
  q: 'q',
  lat: 'lat',
  lng: 'lng',
  radiusMiles: 'radiusMiles',
  state: 'state',
  denominationId: 'denominationId',
  worshipStyle: 'worshipStyle',
  wheelchairAccessible: 'wheelchairAccessible',
  dayOfWeek: 'dayOfWeek',
  startTimeBefore: 'startTimeBefore',
  startTimeAfter: 'startTimeAfter',
  sort: 'sort',
  page: 'page',
  pageSize: 'pageSize',
  status: 'status',
  survivingId: 'survivingId',
} as const;

export const DIRECTORY_API = {
  denominations: `${DIRECTORY_API_PREFIX}${DIRECTORY_ROUTES.denominations}`,
  churches: `${DIRECTORY_API_PREFIX}${DIRECTORY_ROUTES.churches}`,
  search: `${DIRECTORY_API_PREFIX}${DIRECTORY_ROUTES.search}`,
  corrections: `${DIRECTORY_API_PREFIX}${DIRECTORY_ROUTES.corrections}`,
  church: (slugOrId: string): string => `${DIRECTORY_API_PREFIX}${churchRoute(slugOrId)}`,
  approveCorrection: (id: string): string =>
    `${DIRECTORY_API_PREFIX}${DIRECTORY_ROUTES.corrections}/${id}${DIRECTORY_ROUTES.approve}`,
  rejectCorrection: (id: string): string =>
    `${DIRECTORY_API_PREFIX}${DIRECTORY_ROUTES.corrections}/${id}${DIRECTORY_ROUTES.reject}`,
  churchSchedules: (churchId: string): string =>
    `${DIRECTORY_API_PREFIX}${DIRECTORY_ROUTES.churches}/${churchId}${DIRECTORY_ROUTES.schedules}`,
  schedule: (id: string): string => `${DIRECTORY_API_PREFIX}${DIRECTORY_ROUTES.schedules}/${id}`,
  churchMinistries: (churchId: string): string =>
    `${DIRECTORY_API_PREFIX}${DIRECTORY_ROUTES.churches}/${churchId}${DIRECTORY_ROUTES.ministries}`,
  ministry: (id: string): string => `${DIRECTORY_API_PREFIX}${DIRECTORY_ROUTES.ministries}/${id}`,
  churchCampuses: (churchId: string): string =>
    `${DIRECTORY_API_PREFIX}${DIRECTORY_ROUTES.churches}/${churchId}${DIRECTORY_ROUTES.campuses}`,
  campus: (id: string): string => `${DIRECTORY_API_PREFIX}${DIRECTORY_ROUTES.campuses}/${id}`,
} as const;
