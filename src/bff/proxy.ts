import { HttpStatusCode } from '@angular/common/http';
import type { Request, Response as ExpressResponse, NextFunction } from 'express';
import { refreshTokenGrant } from 'openid-client';
import { getOidcConfig } from './oidc';
import { BFF_SETTING_KEYS, requiredUrlSetting } from './settings';
import { logger } from '../telemetry/logging';
import { COOKIE_HEADER, CSRF_HEADER, MISSING_CSRF_ERROR } from '../shared/bff-contract';
import {
  AUTHORIZATION_HEADER,
  bearerAuthorization,
  HOP_BY_HOP_HEADERS,
  HTTP_METHODS,
  WWW_AUTHENTICATE_HEADER,
} from './http-headers';
import { statusCodeOf } from '../shared/http-status';
import { SESSION_SAVE_FAILED, sessionError } from './session-errors';
import { TOKEN_REFRESH_LEAD_MS, tokenExpiryFrom } from './token-lifetime';

const PROACTIVE_REFRESH_FAILED_LOG = '[BFF proxy] Proactive token refresh failed';

const REFRESH_AFTER_REJECTION_FAILED_LOG = '[BFF proxy] Token refresh on 401 failed';

export const OUTSIDE_UPSTREAM_LOG = '[BFF proxy] Refused a path that leaves the upstream API';

export const OUTSIDE_UPSTREAM_ERROR = 'The path leaves the upstream API.';

const MUTATING_METHODS = new Set<string>([HTTP_METHODS.post, HTTP_METHODS.put, HTTP_METHODS.patch, HTTP_METHODS.delete]);

const DROP_REQUEST_HEADERS = new Set<string>([
  HOP_BY_HOP_HEADERS.host,
  HOP_BY_HOP_HEADERS.connection,
  HOP_BY_HOP_HEADERS.transferEncoding,
  CSRF_HEADER.toLowerCase(),
  COOKIE_HEADER.toLowerCase(),
]);

const DROP_RESPONSE_HEADERS = new Set<string>([
  HOP_BY_HOP_HEADERS.connection,
  HOP_BY_HOP_HEADERS.keepAlive,
  HOP_BY_HOP_HEADERS.transferEncoding,
  HOP_BY_HOP_HEADERS.contentEncoding,
  HOP_BY_HOP_HEADERS.contentLength,
]);

export function csrfForMutating(
  req: Request,
  res: ExpressResponse,
  next: NextFunction,
): void {
  if (MUTATING_METHODS.has(req.method) && !req.headers[CSRF_HEADER.toLowerCase()]) {
    res.status(HttpStatusCode.Forbidden).json({ error: MISSING_CSRF_ERROR });
    return;
  }
  next();
}

async function refreshAndSave(req: Request): Promise<void> {
  const { refreshToken } = req.session;
  if (!refreshToken) return;

  const config = await getOidcConfig();
  const newTokens = await refreshTokenGrant(config, refreshToken);

  req.session.accessToken = newTokens.access_token;
  if (newTokens.refresh_token) {
    req.session.refreshToken = newTokens.refresh_token;
  }
  req.session.tokenExpiresAt = tokenExpiryFrom(newTokens.expires_in);

  await new Promise<void>((resolve, reject) =>
    req.session.save((err: unknown) =>
      err ? reject(sessionError(err, SESSION_SAVE_FAILED)) : resolve(),
    ),
  );
}

async function refreshBeforeExpiry(req: Request): Promise<void> {
  const { accessToken, refreshToken, tokenExpiresAt } = req.session;
  if (
    accessToken &&
    refreshToken &&
    tokenExpiresAt !== undefined &&
    Date.now() >= tokenExpiresAt - TOKEN_REFRESH_LEAD_MS
  ) {
    try {
      await refreshAndSave(req);
    } catch (err) {
      logger.warn({ err }, PROACTIVE_REFRESH_FAILED_LOG);
    }
  }
}

async function readRequestBody(req: Request): Promise<Uint8Array<ArrayBuffer> | undefined> {
  if (([HTTP_METHODS.get, HTTP_METHODS.head] as string[]).includes(req.method)) {
    return undefined;
  }

  const chunks: Uint8Array<ArrayBuffer>[] = [];
  for await (const chunk of req as AsyncIterable<unknown>) {
    if (Buffer.isBuffer(chunk)) {
      const view = new Uint8Array(chunk.byteLength);
      view.set(new Uint8Array(chunk.buffer, chunk.byteOffset, chunk.byteLength));
      chunks.push(view);
    } else if (typeof chunk === 'string') {
      chunks.push(new TextEncoder().encode(chunk));
    }
  }
  let totalLen = 0;
  for (const c of chunks) totalLen += c.byteLength;
  const combined = new Uint8Array(totalLen);
  let pos = 0;
  for (const c of chunks) {
    combined.set(c, pos);
    pos += c.byteLength;
  }
  return combined;
}

function forwardedHeaders(req: Request): Record<string, string> {
  const out: Record<string, string> = {};
  for (const [k, v] of Object.entries(req.headers)) {
    if (DROP_REQUEST_HEADERS.has(k.toLowerCase())) continue;
    if (typeof v === 'string') {
      out[k] = v;
    } else if (Array.isArray(v)) {
      out[k] = v.join(', ');
    }
  }

  const token = req.session.accessToken;
  if (token) {
    out[AUTHORIZATION_HEADER] = bearerAuthorization(token);
  } else {
    delete out[AUTHORIZATION_HEADER];
  }

  return out;
}

export async function directoryProxy(
  req: Request,
  res: ExpressResponse,
  _next: NextFunction,
): Promise<void> {
  const base = requiredUrlSetting(BFF_SETTING_KEYS.DirectoryApiAddress).toString().replace(/\/$/, '');

  const relativePath = req.url.replace(/^\/+/, '');
  const targetUrl = new URL(relativePath, `${base}/`);
  if (!targetUrl.href.startsWith(`${base}/`)) {
    logger.warn({ target: targetUrl.origin }, OUTSIDE_UPSTREAM_LOG);
    res.status(HttpStatusCode.BadRequest).json({ error: OUTSIDE_UPSTREAM_ERROR });
    return;
  }

  await refreshBeforeExpiry(req);

  const bodyBuffer = await readRequestBody(req);

  const doFetch = (): Promise<globalThis.Response> =>
    fetch(targetUrl, {
      method: req.method,
      headers: forwardedHeaders(req),
      body: bodyBuffer,
    });

  let apiResponse = await doFetch();

  if (
    statusCodeOf(apiResponse) === HttpStatusCode.Unauthorized &&
    apiResponse.headers.get(WWW_AUTHENTICATE_HEADER) !== null &&
    req.session.refreshToken
  ) {
    try {
      await refreshAndSave(req);
      apiResponse = await doFetch();
    } catch (err) {
      logger.warn({ err }, REFRESH_AFTER_REJECTION_FAILED_LOG);
    }
  }

  res.status(apiResponse.status);
  apiResponse.headers.forEach((value: string, key: string) => {
    if (!DROP_RESPONSE_HEADERS.has(key.toLowerCase())) {
      res.setHeader(key, value);
    }
  });

  const body = await apiResponse.arrayBuffer();
  res.end(Buffer.from(body));
}
