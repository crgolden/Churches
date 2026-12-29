import { createHash } from 'node:crypto';
import { trace } from '@opentelemetry/api';
import type { Request, Response, NextFunction } from 'express';
import { CLAIM_TYPES } from '../shared/bff-contract';

export const USER_ATTRIBUTE = 'enduser.id';
export const SESSION_HASH_ATTRIBUTE = 'session.hash';

const HASH_ALGORITHM = 'sha256';
const HASH_ENCODING = 'hex';

export function sessionHashOf(sessionId: string): string {
  return createHash(HASH_ALGORITHM).update(sessionId).digest(HASH_ENCODING);
}

export function nameCaller(req: Request, _res: Response, next: NextFunction): void {
  const userId = req.session.claims?.find((claim) => claim.type === CLAIM_TYPES.subject)?.value;

  if (userId) {
    trace.getActiveSpan()?.setAttributes({
      [USER_ATTRIBUTE]: userId,
      [SESSION_HASH_ATTRIBUTE]: sessionHashOf(req.sessionID),
    });
  }

  next();
}
