import type { Request } from 'express';
import { newText } from '@crgolden/modules/testing';
import { regenerateSession } from './regenerate-session';

function requestWhoseRegenerateAnswers(failure: unknown): Request {
  return {
    session: { regenerate: (cb: (err: unknown) => void) => cb(failure) },
  } as unknown as Request;
}

describe('regenerateSession', () => {
  it('resolves once the store has issued a new session', async () => {
    await expect(regenerateSession(requestWhoseRegenerateAnswers(null))).resolves.toBeUndefined();
  });

  it('rejects when the store cannot, so nobody is signed in under the old session id', async () => {
    const failure = new Error(newText());

    await expect(regenerateSession(requestWhoseRegenerateAnswers(failure))).rejects.toBe(failure);
  });
});
