export const SESSION_SAVE_FAILED = 'Session save failed';

export const SESSION_DESTROY_FAILED = 'Session destroy failed';

export const SESSION_REGENERATE_FAILED = 'Session regenerate failed';

export function sessionError(err: unknown, message: string): Error {
  if (err instanceof Error) {
    return err;
  }
  return new Error(message, { cause: err });
}
