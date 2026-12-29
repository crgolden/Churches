import type { Request, Response, NextFunction } from 'express';
import { newId, newText } from '@crgolden/modules/testing';
import { nameCaller, SESSION_HASH_ATTRIBUTE, sessionHashOf, USER_ATTRIBUTE } from './caller-trace';
import { CLAIM_TYPES } from '../shared/bff-contract';

const { getActiveSpan } = vi.hoisted(() => ({ getActiveSpan: vi.fn() }));

vi.mock('@opentelemetry/api', async (importOriginal) => {
  const actual = await importOriginal<typeof import('@opentelemetry/api')>();
  return { ...actual, trace: { ...actual.trace, getActiveSpan } };
});

const RES = {} as Response;

function requestFrom(sessionID: string, claims?: { type: string; value: string }[]): Request {
  return { sessionID, session: { claims } } as unknown as Request;
}

describe('sessionHashOf', () => {
  it('gives one session the same hash every time and another session a different one', () => {
    const sessionId = newId();

    expect(sessionHashOf(sessionId)).toBe(sessionHashOf(sessionId));
    expect(sessionHashOf(sessionId)).not.toBe(sessionHashOf(newId()));
  });

  it('never contains the session id it stands for', () => {
    const sessionId = newId();

    expect(sessionHashOf(sessionId)).not.toContain(sessionId);
  });
});

describe('nameCaller', () => {
  beforeEach(() => getActiveSpan.mockReset());

  it('names the signed-in user and the hash of their session', () => {
    const span = { setAttributes: vi.fn() };
    getActiveSpan.mockReturnValue(span);
    const userId = newId();
    const sessionId = newId();

    nameCaller(requestFrom(sessionId, [{ type: CLAIM_TYPES.subject, value: userId }]), RES, vi.fn() as NextFunction);

    expect(span.setAttributes).toHaveBeenCalledExactlyOnceWith({
      [USER_ATTRIBUTE]: userId,
      [SESSION_HASH_ATTRIBUTE]: sessionHashOf(sessionId),
    });
  });

  it('leaves a visitor who is not signed in unnamed', () => {
    const span = { setAttributes: vi.fn() };
    getActiveSpan.mockReturnValue(span);

    nameCaller(requestFrom(newId()), RES, vi.fn() as NextFunction);

    expect(span.setAttributes).not.toHaveBeenCalled();
  });

  it('leaves a session with no user id unnamed', () => {
    const span = { setAttributes: vi.fn() };
    getActiveSpan.mockReturnValue(span);

    nameCaller(requestFrom(newId(), [{ type: CLAIM_TYPES.name, value: newText() }]), RES, vi.fn() as NextFunction);

    expect(span.setAttributes).not.toHaveBeenCalled();
  });

  it('continues the chain when nothing is being traced', () => {
    getActiveSpan.mockReturnValue(undefined);
    const next = vi.fn() as NextFunction;

    nameCaller(requestFrom(newId(), [{ type: CLAIM_TYPES.subject, value: newId() }]), RES, next);

    expect(next).toHaveBeenCalledOnce();
  });
});
