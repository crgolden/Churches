export const APP_PATHS = {
  churches: 'churches',
  contribute: 'contribute',
  adminModeration: 'admin/moderation',
} as const;

export const HOME_URL = '/';

export const HOME_PATH = HOME_URL.slice(1);

export const SLUG_PARAMETER = 'slug';

export const CHURCHES_URL = `/${APP_PATHS.churches}`;

export function churchUrl(slug: string): string {
  return `${CHURCHES_URL}/${slug}`;
}

export function contributeUrl(slug: string): string {
  return `/${APP_PATHS.contribute}/${slug}`;
}

export const MODERATION_URL = `/${APP_PATHS.adminModeration}`;

export const ROUTE_DATA_KEYS = {
  church: 'church',
  churchCount: 'churchCount',
  corrections: 'corrections',
  denominations: 'denominations',
  results: 'results',
} as const;
