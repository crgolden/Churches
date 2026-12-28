import { DOCUMENT } from '@angular/common';
import { Injectable, inject } from '@angular/core';
import { Meta, Title } from '@angular/platform-browser';
import { Church, WORSHIP_STYLES } from './models';
import { injectOrigin } from './origin';
import { PAGE_TITLES, pageTitle } from './page-title';
import { CHURCHES_URL, churchUrl } from '../app/app-paths';
import {
  BREADCRUMB_POSITIONS,
  CANONICAL_LINK_SELECTOR,
  CANONICAL_REL,
  CHURCH_DESCRIPTION_CLOSING,
  COUNTRY_CODE,
  HOME_CRUMB,
  JSON_LD_ELEMENT_ID,
  JSON_LD_MIME_TYPE,
  JSON_LD_KEYS,
  META_NAMES,
  META_PROPERTIES,
  OG_TYPES,
  ROBOTS_NOINDEX,
  SCHEMA_CONTEXT,
  SCHEMA_PROPERTIES,
  SCHEMA_TYPES,
  TWITTER_CARD,
  UNKNOWN_WORSHIP_STYLE_ADJECTIVE,
} from './seo-contract';
import { ROOT_SCOPE } from './injection-scope';

@Injectable({ providedIn: ROOT_SCOPE })
export class SeoService {
  private readonly meta = inject(Meta);
  private readonly title = inject(Title);
  private readonly document = inject(DOCUMENT);
  private readonly origin = injectOrigin();

  setPage(ogTitle: string, description: string, canonicalPath: string): void {
    const canonicalUrl = `${this.origin}${canonicalPath}`;
    this.meta.updateTag({ name: META_NAMES.description, content: description });
    this.setCanonical(canonicalUrl);
    this.meta.updateTag({ property: META_PROPERTIES.ogTitle, content: ogTitle });
    this.meta.updateTag({ property: META_PROPERTIES.ogDescription, content: description });
    this.meta.updateTag({ property: META_PROPERTIES.ogUrl, content: canonicalUrl });
    this.meta.updateTag({ property: META_PROPERTIES.ogType, content: OG_TYPES.website });
    this.meta.updateTag({ name: META_NAMES.twitterCard, content: TWITTER_CARD });
  }

  setChurchMeta(church: Church): void {
    const worshipStyleLabel =
      WORSHIP_STYLES.find(s => s.value === church.worshipStyle)?.label ?? UNKNOWN_WORSHIP_STYLE_ADJECTIVE;
    const description =
      `${church.canonicalName} — a ${worshipStyleLabel} church in ${church.city}, ${church.state}. ${CHURCH_DESCRIPTION_CLOSING}`;
    const canonicalPath = churchUrl(church.slug);
    const canonicalUrl = `${this.origin}${canonicalPath}`;

    this.title.setTitle(pageTitle(church.canonicalName));
    this.meta.updateTag({ name: META_NAMES.description, content: description });
    this.setCanonical(canonicalUrl);
    this.meta.updateTag({ property: META_PROPERTIES.ogTitle, content: church.canonicalName });
    this.meta.updateTag({ property: META_PROPERTIES.ogDescription, content: description });
    this.meta.updateTag({ property: META_PROPERTIES.ogUrl, content: canonicalUrl });
    this.meta.updateTag({ property: META_PROPERTIES.ogType, content: OG_TYPES.place });
    this.meta.updateTag({ name: META_NAMES.twitterCard, content: TWITTER_CARD });
    this.setJsonLd(this.buildChurchJsonLd(church, canonicalUrl));
  }

  setNoIndex(): void {
    this.meta.updateTag({ name: META_NAMES.robots, content: ROBOTS_NOINDEX });
  }

  removeJsonLd(): void {
    const existing = this.document.getElementById(JSON_LD_ELEMENT_ID);
    existing?.remove();
  }

  private setCanonical(url: string): void {
    let link = this.document.querySelector<HTMLLinkElement>(CANONICAL_LINK_SELECTOR);
    if (!link) {
      link = this.document.createElement('link');
      link.setAttribute('rel', CANONICAL_REL);
      this.document.head.appendChild(link);
    }
    link.setAttribute('href', url);
  }

  private setJsonLd(data: object): void {
    this.removeJsonLd();
    const script = this.document.createElement('script');
    script.id = JSON_LD_ELEMENT_ID;
    script.setAttribute('type', JSON_LD_MIME_TYPE);
    script.text = JSON.stringify(data);
    this.document.head.appendChild(script);
  }

  private buildChurchJsonLd(church: Church, canonicalUrl: string): object {
    const address: Record<string, string> = {
      [JSON_LD_KEYS.type]: SCHEMA_TYPES.postalAddress,
      addressLocality: church.city,
      addressRegion: church.state,
      postalCode: church.zip,
      addressCountry: COUNTRY_CODE,
    };
    if (church.street) {
      address[SCHEMA_PROPERTIES.streetAddress] = church.street;
    }

    const churchNode: Record<string, unknown> = {
      [JSON_LD_KEYS.type]: SCHEMA_TYPES.church,
      name: church.canonicalName,
      address,
      url: canonicalUrl,
    };

    if (church.latitude && church.longitude) {
      churchNode[SCHEMA_PROPERTIES.geo] = {
        [JSON_LD_KEYS.type]: SCHEMA_TYPES.geoCoordinates,
        [SCHEMA_PROPERTIES.latitude]: church.latitude,
        longitude: church.longitude,
      };
    }

    if (church.phoneNumber) {
      churchNode[SCHEMA_PROPERTIES.telephone] = church.phoneNumber;
    }

    if (church.website) {
      churchNode[SCHEMA_PROPERTIES.sameAs] = church.website;
    }

    const breadcrumb = {
      [JSON_LD_KEYS.type]: SCHEMA_TYPES.breadcrumbList,
      itemListElement: [
        {
          [JSON_LD_KEYS.type]: SCHEMA_TYPES.listItem,
          position: BREADCRUMB_POSITIONS.home,
          name: HOME_CRUMB,
          item: this.origin,
        },
        {
          [JSON_LD_KEYS.type]: SCHEMA_TYPES.listItem,
          position: BREADCRUMB_POSITIONS.churches,
          name: PAGE_TITLES.browseChurches,
          item: `${this.origin}${CHURCHES_URL}`,
        },
        {
          [JSON_LD_KEYS.type]: SCHEMA_TYPES.listItem,
          position: BREADCRUMB_POSITIONS.church,
          name: church.canonicalName,
          item: canonicalUrl,
        },
      ],
    };

    return {
      [JSON_LD_KEYS.context]: SCHEMA_CONTEXT,
      [JSON_LD_KEYS.graph]: [churchNode, breadcrumb],
    };
  }
}
