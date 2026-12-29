import { HttpStatusCode } from '@angular/common/http';
import { Router, type Request, type Response, type NextFunction } from 'express';
import {
  buildAuthorizationUrl,
  authorizationCodeGrant,
  buildEndSessionUrl,
  fetchUserInfo,
  randomPKCECodeVerifier,
  calculatePKCECodeChallenge,
  randomState,
} from 'openid-client';
import { getOidcConfig } from './oidc';
import { logger } from '../telemetry/logging';
import {
  BFF_PATHS,
  BFF_ROUTES,
  CLAIM_TYPES,
  CSRF_HEADER,
  MISSING_CSRF_ERROR,
  SID_QUERY_PARAMETER,
} from '../shared/bff-contract';
import { SESSION_DESTROY_FAILED, SESSION_SAVE_FAILED, sessionError } from './session-errors';
import { regenerateSession } from './regenerate-session';
import { tokenExpiryFrom } from './token-lifetime';

const SCOPES = 'offline_access openid profile email directory';

const CODE_CHALLENGE_METHOD = 'S256';

const FALLBACK_HOST = 'localhost';

const LOGIN_FAILED_LOG = '[BFF /login]';

const CALLBACK_FAILED_LOG = '[BFF /callback]';

const LOGOUT_FAILED_LOG = '[BFF /logout]';

export const BFF_ERRORS = {
  loginFailed: 'Login initiation failed',
  invalidSessionState: 'Invalid or expired session state',
  missingSub: 'Missing sub claim in ID token',
  callbackFailed: 'Callback processing failed',
  invalidSessionIdentifier: 'Invalid session identifier',
} as const;

export const ID_TOKEN_HINT_PARAMETER = 'id_token_hint';

export const JWT_ENCODINGS = {
  segment: 'base64url',
  text: 'utf8',
} as const;

const ACCESS_TOKEN_CLAIM_ALLOWLIST = [CLAIM_TYPES.moderator] as const;

function accessTokenClaims(accessToken: string | undefined): Record<string, unknown> {
  const payload = accessToken?.split('.')[1];
  if (!payload) {
    return {};
  }

  try {
    const decoded = JSON.parse(Buffer.from(payload, JWT_ENCODINGS.segment).toString(JWT_ENCODINGS.text)) as Record<string, unknown>;
    const picked: Record<string, unknown> = {};
    for (const claim of ACCESS_TOKEN_CLAIM_ALLOWLIST) {
      if (decoded[claim] !== undefined) {
        picked[claim] = decoded[claim];
      }
    }
    return picked;
  } catch {
    return {};
  }
}

function stringifyClaimValue(value: unknown): string {
  if (typeof value === 'string') return value;
  if (
    typeof value === 'number' ||
    typeof value === 'boolean' ||
    typeof value === 'bigint'
  ) {
    return String(value);
  }
  return JSON.stringify(value);
}

function getOrigin(req: Request): string {
  const proto =
    (req.headers['x-forwarded-proto'] as string | undefined) ?? req.protocol;
  const host =
    (req.headers['x-forwarded-host'] as string | undefined) ??
    (req.headers.host) ??
    FALLBACK_HOST;
  return `${proto}://${host}`;
}

function saveSession(req: Request): Promise<void> {
  return new Promise((resolve, reject) =>
    req.session.save((err) =>
      err ? reject(sessionError(err, SESSION_SAVE_FAILED)) : resolve(),
    ),
  );
}

function destroySession(req: Request): Promise<void> {
  return new Promise((resolve, reject) =>
    req.session.destroy((err) =>
      err ? reject(sessionError(err, SESSION_DESTROY_FAILED)) : resolve(),
    ),
  );
}

function providerSessionId(req: Request): string | null {
  return req.session.claims?.find((claim) => claim.type === CLAIM_TYPES.sid)?.value ?? null;
}

function buildLogoutUrl(providerSid: string | null): string {
  return providerSid === null
    ? BFF_PATHS.logout
    : `${BFF_PATHS.logout}?${SID_QUERY_PARAMETER}=${encodeURIComponent(providerSid)}`;
}

export function requireCsrf(
  req: Request,
  res: Response,
  next: NextFunction,
): void {
  if (!req.headers[CSRF_HEADER.toLowerCase()]) {
    res.status(HttpStatusCode.Forbidden).json({ error: MISSING_CSRF_ERROR });
    return;
  }
  next();
}

export function buildBffRouter(): Router {
  const router = Router();

  router.get(BFF_ROUTES.login, async (req: Request, res: Response) => {
    try {
      const config = await getOidcConfig();
      const codeVerifier = randomPKCECodeVerifier();
      const codeChallenge = await calculatePKCECodeChallenge(codeVerifier);
      const state = randomState();

      req.session.pkceCodeVerifier = codeVerifier;
      req.session.oauthState = state;
      await saveSession(req);

      const redirectUrl = buildAuthorizationUrl(config, {
        redirect_uri: `${getOrigin(req)}${BFF_PATHS.callback}`,
        scope: SCOPES,
        code_challenge: codeChallenge,
        code_challenge_method: CODE_CHALLENGE_METHOD,
        state,
      });

      res.redirect(redirectUrl.href);
    } catch (err) {
      logger.error({ err }, LOGIN_FAILED_LOG);
      res.status(HttpStatusCode.InternalServerError).json({ error: BFF_ERRORS.loginFailed });
    }
  });

  router.get(BFF_ROUTES.callback, async (req: Request, res: Response) => {
    try {
      const config = await getOidcConfig();
      const { pkceCodeVerifier, oauthState } = req.session;

      if (!pkceCodeVerifier || !oauthState) {
        res.status(HttpStatusCode.BadRequest).json({ error: BFF_ERRORS.invalidSessionState });
        return;
      }

      const currentUrl = new URL(
        `${getOrigin(req)}${req.originalUrl}`,
      );

      const tokens = await authorizationCodeGrant(config, currentUrl, {
        pkceCodeVerifier,
        expectedState: oauthState,
      });

      const idClaims = tokens.claims();
      const idSubject = idClaims?.[CLAIM_TYPES.subject];
      const sub = typeof idSubject === 'string' ? idSubject : null;

      if (!sub) {
        res.status(HttpStatusCode.InternalServerError).json({ error: BFF_ERRORS.missingSub });
        return;
      }

      const userInfo = await fetchUserInfo(config, tokens.access_token, sub);

      const merged: Record<string, unknown> = {
        ...idClaims,
        ...userInfo,
        ...accessTokenClaims(tokens.access_token),
      };

      const claims: { type: string; value: string }[] = [];
      for (const [key, raw] of Object.entries(merged)) {
        if (raw === undefined || raw === null) continue;
        if (Array.isArray(raw)) {
          for (const item of raw) {
            claims.push({ type: key, value: stringifyClaimValue(item) });
          }
        } else {
          claims.push({ type: key, value: stringifyClaimValue(raw) });
        }
      }

      await regenerateSession(req);

      req.session.accessToken = tokens.access_token;
      req.session.refreshToken = tokens.refresh_token;
      req.session.idToken = tokens.id_token;
      req.session.tokenExpiresAt = tokenExpiryFrom(tokens.expires_in);
      req.session.claims = claims;
      await saveSession(req);

      res.redirect('/');
    } catch (err) {
      logger.error({ err }, CALLBACK_FAILED_LOG);
      res.status(HttpStatusCode.InternalServerError).json({ error: BFF_ERRORS.callbackFailed });
    }
  });

  router.get(BFF_ROUTES.user, requireCsrf, (req: Request, res: Response) => {
    if (!req.session.claims) {
      res.json(null);
      return;
    }

    const claims = [
      ...req.session.claims,
      {
        type: CLAIM_TYPES.logoutUrl,
        value: buildLogoutUrl(providerSessionId(req)),
      },
    ];

    res.json(claims);
  });

  router.get(BFF_ROUTES.logout, async (req: Request, res: Response) => {
    const providerSid = providerSessionId(req);
    if (providerSid !== null && req.query[SID_QUERY_PARAMETER] !== providerSid) {
      res.status(HttpStatusCode.BadRequest).json({ error: BFF_ERRORS.invalidSessionIdentifier });
      return;
    }

    try {
      const config = await getOidcConfig();
      const idToken = req.session.idToken;

      await destroySession(req);

      const origin = getOrigin(req);
      const params: Record<string, string> = {
        post_logout_redirect_uri: `${origin}/`,
      };

      if (idToken) {
        params[ID_TOKEN_HINT_PARAMETER] = idToken;
      }

      const endSessionUrl = buildEndSessionUrl(config, params);
      res.redirect(endSessionUrl.href);
    } catch (err) {
      logger.error({ err }, LOGOUT_FAILED_LOG);
      res.redirect('/');
    }
  });

  return router;
}
