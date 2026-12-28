export const CSRF_HEADER = 'X-CSRF';

export const CSRF_HEADER_VALUE = '1';

export const REQUEST_ID_HEADER = 'X-Request-ID';

export const COOKIE_HEADER = 'Cookie';

export const MISSING_CSRF_ERROR = `Missing ${CSRF_HEADER} header`;

export const BFF_SEGMENT = 'bff';

export const BFF_PREFIX = `/${BFF_SEGMENT}`;

export const BFF_ROUTES = {
  login: '/login',
  callback: '/callback',
  user: '/user',
  logout: '/logout',
} as const;

export const BFF_PATHS = {
  login: `${BFF_PREFIX}${BFF_ROUTES.login}`,
  callback: `${BFF_PREFIX}${BFF_ROUTES.callback}`,
  user: `${BFF_PREFIX}${BFF_ROUTES.user}`,
  logout: `${BFF_PREFIX}${BFF_ROUTES.logout}`,
} as const;

export const BFF_USER_RELATIVE_PATH = `${BFF_SEGMENT}${BFF_ROUTES.user}`;

export const SID_QUERY_PARAMETER = 'sid';

export const RETURN_URL_QUERY_PARAMETER = 'returnUrl';

export const CLAIM_TYPES = {
  logoutUrl: 'bff:logout_url',
  moderator: 'churches.mod',
  name: 'name',
  sid: 'sid',
  subject: 'sub',
} as const;

export const MODERATOR_CLAIM_VALUE = 'true';
