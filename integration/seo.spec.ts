import { test, expect } from '@playwright/test';
import { AngularSsrMarkers } from '../e2e/angular-ssr-constants.js';
import { churchesUrl, createTestStore, newChurchWithDetails } from '../e2e/test-data.js';
import { churchUrl } from '../src/app/app-paths';
import { SEARCH_PARAM_NAMES } from '../src/shared/directory-api';
import {
  CANONICAL_REL,
  JSON_LD_MIME_TYPE,
  META_NAMES,
  META_PROPERTIES,
  SCHEMA_TYPES,
} from '../src/shared/seo-contract';

test('the churches list page is server-rendered with its SEO tags', async ({ request }) => {
  const store = createTestStore();
  const church = newChurchWithDetails();
  await store.reset();
  await store.seedChurch(church);

  const response = await request.get(churchesUrl({ [SEARCH_PARAM_NAMES.q]: church.canonicalName }));
  const html = await response.text();

  expect(response.ok()).toBeTruthy();
  expect(html).toContain(AngularSsrMarkers.serverContextAttribute);
  expect(html).toMatch(/<title[^>]*>/);
  expect(html).toContain(META_PROPERTIES.ogTitle);
  expect(html).toContain(META_NAMES.twitterCard);
});

test('a church page is server-rendered with its full SEO tags', async ({ request }) => {
  const store = createTestStore();
  const church = newChurchWithDetails();
  await store.reset();
  await store.seedChurch(church);

  const response = await request.get(churchUrl(church.slug));
  const html = await response.text();

  expect(response.ok()).toBeTruthy();
  expect(html).toContain(AngularSsrMarkers.serverContextAttribute);
  expect(html).toContain(`data-church-id="${church.id}"`);
  expect(html).toMatch(/<title[^>]*>[^<]*\S[^<]*<\/title>/);
  expect(html).toContain(`name="${META_NAMES.description}"`);
  expect(html).toContain(`rel="${CANONICAL_REL}"`);
  expect(html).toContain(META_PROPERTIES.ogTitle);
  expect(html).toContain(META_PROPERTIES.ogDescription);
  expect(html).toContain(META_PROPERTIES.ogUrl);
  expect(html).toContain(META_NAMES.twitterCard);
  expect(html).toContain(JSON_LD_MIME_TYPE);
  expect(html).toContain(`"${SCHEMA_TYPES.church}"`);
});
