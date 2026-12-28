import { HttpStatusCode } from '@angular/common/http';
import type { Request, Response } from 'express';
import { logger } from '../telemetry/logging';
import { BFF_SETTING_KEYS, requiredUrlSetting } from './settings';
import { CONTENT_TYPE_HEADER, HOP_BY_HOP_HEADERS } from './http-headers';
import { statusCodeOf } from '../shared/http-status';

export const SITEMAP_UPSTREAM_FAILED_MESSAGE = 'Sitemap upstream fetch failed';

const INDEX_FETCH_FAILED_LOG = 'Failed to fetch sitemap index from blob storage';

const CHUNK_FETCH_FAILED_LOG = 'Failed to fetch sitemap chunk from blob storage';

export const SITEMAP_INDEX_CONTENT_TYPE = 'application/xml';

export const SITEMAP_CHUNK_CONTENT_TYPE = 'application/gzip';

export const SITEMAP_FILE_NAMES = {
  index: 'sitemap-index.xml',
  chunkPrefix: 'sitemap-',
  chunkSuffix: '.xml.gz',
} as const;

export function sitemapChunkFileName(index: number): string {
  return `${SITEMAP_FILE_NAMES.chunkPrefix}${index}${SITEMAP_FILE_NAMES.chunkSuffix}`;
}

const CHUNK_FILENAME_PATTERN = /^sitemap-\d+\.xml\.gz$/;

function resolveBlobUrl(path: string): string {
  const base = requiredUrlSetting(BFF_SETTING_KEYS.SitemapBlobBaseUrl).toString();
  return new URL(path, base.endsWith('/') ? base : `${base}/`).toString();
}

async function sendBlob(res: Response, blobUrl: string, contentType: string): Promise<void> {
  const blobResponse = await fetch(blobUrl);
  if (!blobResponse.ok) {
    res.status(statusCodeOf(blobResponse) === HttpStatusCode.NotFound ? HttpStatusCode.NotFound : HttpStatusCode.BadGateway);
    res.end(SITEMAP_UPSTREAM_FAILED_MESSAGE);
    return;
  }

  const body = Buffer.from(await blobResponse.arrayBuffer());
  res.status(HttpStatusCode.Ok);
  res.setHeader(CONTENT_TYPE_HEADER, contentType);
  res.setHeader(HOP_BY_HOP_HEADERS.contentLength, body.length.toString());
  res.end(body);
}

export async function sitemapIndexHandler(_req: Request, res: Response): Promise<void> {
  const blobUrl = resolveBlobUrl(SITEMAP_FILE_NAMES.index);

  try {
    await sendBlob(res, blobUrl, SITEMAP_INDEX_CONTENT_TYPE);
  } catch (err) {
    logger.error({ err }, INDEX_FETCH_FAILED_LOG);
    if (!res.headersSent) {
      res.status(HttpStatusCode.BadGateway);
      res.end(SITEMAP_UPSTREAM_FAILED_MESSAGE);
    }
  }
}

export async function sitemapChunkHandler(req: Request, res: Response): Promise<void> {
  const file = req.params['file'];
  if (typeof file !== 'string' || !CHUNK_FILENAME_PATTERN.test(file)) {
    res.status(HttpStatusCode.NotFound);
    res.end();
    return;
  }

  const blobUrl = resolveBlobUrl(`sitemaps/${file}`);

  try {
    await sendBlob(res, blobUrl, SITEMAP_CHUNK_CONTENT_TYPE);
  } catch (err) {
    logger.error({ err }, CHUNK_FETCH_FAILED_LOG);
    if (!res.headersSent) {
      res.status(HttpStatusCode.BadGateway);
      res.end(SITEMAP_UPSTREAM_FAILED_MESSAGE);
    }
  }
}
