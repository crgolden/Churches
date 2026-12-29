import type { Request } from 'express';
import { SESSION_REGENERATE_FAILED, sessionError } from './session-errors';

export function regenerateSession(req: Request): Promise<void> {
  return new Promise((resolve, reject) =>
    req.session.regenerate((err: unknown) =>
      err ? reject(sessionError(err, SESSION_REGENERATE_FAILED)) : resolve(),
    ),
  );
}
