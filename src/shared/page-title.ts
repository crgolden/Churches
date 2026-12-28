export const SITE_NAME = 'Churches';

export const PAGE_TITLES = {
  home: 'Find Your Church Home',
  browseChurches: 'Browse Churches',
  findAChurch: 'Find a Church',
  suggestACorrection: 'Suggest a Correction',
  moderation: 'Moderation',
  pageNotFound: 'Page Not Found',
} as const;

export function pageTitle(page: string): string {
  return `${page} | ${SITE_NAME}`;
}
