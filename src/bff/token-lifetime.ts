const MILLISECONDS_PER_SECOND = 1000;

export const TOKEN_REFRESH_LEAD_MS = 60_000;

export function tokenExpiryFrom(expiresInSeconds: number | undefined): number | undefined {
  return expiresInSeconds === undefined ? undefined : Date.now() + expiresInSeconds * MILLISECONDS_PER_SECOND;
}
