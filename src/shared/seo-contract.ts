export const JSON_LD_ELEMENT_ID = 'app-json-ld';

export const CANONICAL_REL = 'canonical';

export const CANONICAL_LINK_SELECTOR = `link[rel="${CANONICAL_REL}"]`;

export const JSON_LD_MIME_TYPE = 'application/ld+json';

export const TWITTER_CARD = 'summary';

export const OG_TYPES = {
  website: 'website',
  place: 'place',
} as const;

export const JSON_LD_KEYS = {
  context: '@context',
  graph: '@graph',
  type: '@type',
} as const;

export const SCHEMA_TYPES = {
  church: 'Church',
  postalAddress: 'PostalAddress',
  geoCoordinates: 'GeoCoordinates',
  breadcrumbList: 'BreadcrumbList',
  listItem: 'ListItem',
} as const;

export const HOME_CRUMB = 'Home';

export const SCHEMA_CONTEXT = 'https://schema.org';

export const COUNTRY_CODE = 'US';

export const BREADCRUMB_POSITIONS = { home: 1, churches: 2, church: 3 } as const;

export const ROBOTS_NOINDEX = 'noindex';

export const UNKNOWN_WORSHIP_STYLE_ADJECTIVE = 'Christian';

export const CHURCH_DESCRIPTION_CLOSING = 'Find service times, location, and more.';

export const SCHEMA_PROPERTIES = {
  streetAddress: 'streetAddress',
  telephone: 'telephone',
  sameAs: 'sameAs',
  geo: 'geo',
  latitude: 'latitude',
} as const;

export const META_NAMES = {
  description: 'description',
  robots: 'robots',
  twitterCard: 'twitter:card',
} as const;

export const META_PROPERTIES = {
  ogTitle: 'og:title',
  ogDescription: 'og:description',
  ogUrl: 'og:url',
  ogType: 'og:type',
} as const;
