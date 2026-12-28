import { randomUUID } from 'node:crypto';
import type { Express } from 'express';
import type { MockedFunction } from 'vitest';

vi.mock('express-session', () => {
  const MemoryStore = vi.fn();
  const sessionMiddleware = vi.fn();
  const sessionFactory = Object.assign(vi.fn().mockReturnValue(sessionMiddleware), {
    MemoryStore,
  });
  return { default: sessionFactory };
});

vi.mock('redis', () => ({
  createClient: vi.fn().mockReturnValue({
    on: vi.fn().mockReturnThis(),
    connect: vi.fn().mockResolvedValue(undefined),
  }),
  SocketTimeoutError: class SocketTimeoutError extends Error {},
  SocketClosedUnexpectedlyError: class SocketClosedUnexpectedlyError extends Error {},
  ConnectionTimeoutError: class ConnectionTimeoutError extends Error {},
}));

vi.mock('connect-redis', () => {
  const RedisStore = vi.fn();
  RedisStore.prototype.get = vi.fn();
  RedisStore.prototype.touch = vi.fn();
  return { RedisStore };
});

vi.mock('../telemetry/logging', () => ({
  logger: { error: vi.fn(), warn: vi.fn(), info: vi.fn() },
}));

import session from 'express-session';
import { createClient, SocketTimeoutError } from 'redis';
import { RedisStore } from 'connect-redis';
import { logger } from '../telemetry/logging';
import {
  MEMORY_STORE_IN_PRODUCTION_WARNING,
  REDIS_CONNECTION_ERROR_LOG,
  REDIS_DROP_RECONNECTED_LOG,
  ReconnectingRedisStore,
  REDIS_CLIENT_EVENTS,
  SESSION_COOKIE_NAME,
  SESSION_COOKIE_SAME_SITE,
  applySession,
} from './session';
import { BFF_SETTING_KEYS, InvalidSettingError, MEMORY_SESSION_STORE, PRODUCTION_ENVIRONMENT } from './settings';
import { newMilliseconds, newPort, newPositiveBelow } from '@crgolden/modules/testing';

const SINGLE_ERROR = 1;

function makeApp(): { use: ReturnType<typeof vi.fn> } {
  return { use: vi.fn() };
}

const REDIS_TUNABLE_KEYS = [
  BFF_SETTING_KEYS.RedisSocketTimeoutMs,
  BFF_SETTING_KEYS.RedisPingIntervalMs,
  BFF_SETTING_KEYS.RedisReconnectStepMs,
  BFF_SETTING_KEYS.RedisReconnectMaxDelayMs,
  BFF_SETTING_KEYS.RedisReconnectJitterMs,
] as const;

type RedisTunables = Record<(typeof REDIS_TUNABLE_KEYS)[number], number>;

type RedisReconnectStrategy = (retries: number, cause: Error) => number | Error;

function reconnectStrategy(): RedisReconnectStrategy {
  const callArg = vi.mocked(createClient).mock.calls[0][0] as { socket: { reconnectStrategy: RedisReconnectStrategy } };
  return callArg.socket.reconnectStrategy;
}

function emitRedisEvent(event: string, payload?: unknown): void {
  const client = vi.mocked(createClient).mock.results[0].value as { on: ReturnType<typeof vi.fn> };
  client.on.mock.calls
    .filter(([name]) => name === event)
    .forEach(([, listener]) => (listener as (payload?: unknown) => void)(payload));
}

function newSocketTimeout(): Error {
  return new SocketTimeoutError(newMilliseconds());
}

function storeGet(): MockedFunction<RedisStore['get']> {
  return vi.mocked(RedisStore.prototype.get);
}

function storeTouch(): MockedFunction<RedisStore['touch']> {
  return vi.mocked(RedisStore.prototype.touch);
}

function useRedis(host: string, port: number): RedisTunables {
  const socketTimeout = newMilliseconds() + 1;
  const tunables: RedisTunables = {
    [BFF_SETTING_KEYS.RedisSocketTimeoutMs]: socketTimeout,
    [BFF_SETTING_KEYS.RedisPingIntervalMs]: newPositiveBelow(socketTimeout),
    [BFF_SETTING_KEYS.RedisReconnectStepMs]: newMilliseconds(),
    [BFF_SETTING_KEYS.RedisReconnectMaxDelayMs]: newMilliseconds(),
    [BFF_SETTING_KEYS.RedisReconnectJitterMs]: newMilliseconds(),
  };
  delete process.env[BFF_SETTING_KEYS.SessionStore];
  process.env[BFF_SETTING_KEYS.RedisHost] = host;
  process.env[BFF_SETTING_KEYS.RedisPort] = String(port);
  REDIS_TUNABLE_KEYS.forEach(key => {
    process.env[key] = String(tunables[key]);
  });
  return tunables;
}

describe('applySession', () => {
  const savedEnv: Record<string, string | undefined> = {};
  const ENV_KEYS = [
    BFF_SETTING_KEYS.NodeEnv,
    BFF_SETTING_KEYS.RedisHost,
    BFF_SETTING_KEYS.RedisPort,
    BFF_SETTING_KEYS.RedisPassword,
    BFF_SETTING_KEYS.SessionStore,
    BFF_SETTING_KEYS.SessionSecret,
    ...REDIS_TUNABLE_KEYS,
  ];

  beforeEach(() => {
    ENV_KEYS.forEach(k => {
      savedEnv[k] = process.env[k];
      delete process.env[k];
    });
    process.env[BFF_SETTING_KEYS.SessionStore] = MEMORY_SESSION_STORE;
    process.env[BFF_SETTING_KEYS.SessionSecret] = randomUUID();
    vi.clearAllMocks();
    vi.mocked(session).mockReturnValue(vi.fn() as never);
    vi.mocked(createClient).mockReturnValue({
      on: vi.fn().mockReturnThis(),
      connect: vi.fn().mockResolvedValue(undefined),
    } as never);
  });

  afterEach(() => {
    ENV_KEYS.forEach(k => {
      if (savedEnv[k] === undefined) {
        delete process.env[k];
      } else {
        process.env[k] = savedEnv[k];
      }
    });
  });

  it('throws rather than falling back to MemoryStore when RedisHost is absent', () => {
    delete process.env[BFF_SETTING_KEYS.SessionStore];
    process.env[BFF_SETTING_KEYS.RedisPort] = String(newPort());

    expect(() => applySession(makeApp() as unknown as Express)).toThrow(
      new InvalidSettingError(BFF_SETTING_KEYS.RedisHost),
    );
    expect(vi.mocked(session).MemoryStore).not.toHaveBeenCalled();
  });

  it('throws rather than defaulting the port when RedisPort is absent', () => {
    delete process.env[BFF_SETTING_KEYS.SessionStore];
    process.env[BFF_SETTING_KEYS.RedisHost] = randomUUID();

    expect(() => applySession(makeApp() as unknown as Express)).toThrow(
      new InvalidSettingError(BFF_SETTING_KEYS.RedisPort),
    );
    expect(createClient).not.toHaveBeenCalled();
  });

  it('throws when RedisPort is not an integer', () => {
    delete process.env[BFF_SETTING_KEYS.SessionStore];
    process.env[BFF_SETTING_KEYS.RedisHost] = randomUUID();
    process.env[BFF_SETTING_KEYS.RedisPort] = randomUUID();

    expect(() => applySession(makeApp() as unknown as Express)).toThrow(
      new InvalidSettingError(BFF_SETTING_KEYS.RedisPort),
    );
  });

  it.each(REDIS_TUNABLE_KEYS)('throws rather than defaulting %s when it is absent', (key) => {
    useRedis(randomUUID(), newPort());
    delete process.env[key];

    expect(() => applySession(makeApp() as unknown as Express)).toThrow(new InvalidSettingError(key));
    expect(createClient).not.toHaveBeenCalled();
  });

  it.each(REDIS_TUNABLE_KEYS)('throws when %s is not a positive integer', (key) => {
    useRedis(randomUUID(), newPort());
    process.env[key] = String(-newMilliseconds());

    expect(() => applySession(makeApp() as unknown as Express)).toThrow(new InvalidSettingError(key));
  });

  it('throws when the ping interval would not keep a healthy idle socket inside the socket timeout', () => {
    const tunables = useRedis(randomUUID(), newPort());
    process.env[BFF_SETTING_KEYS.RedisPingIntervalMs] = String(tunables[BFF_SETTING_KEYS.RedisSocketTimeoutMs]);

    expect(() => applySession(makeApp() as unknown as Express)).toThrow(
      new InvalidSettingError(BFF_SETTING_KEYS.RedisPingIntervalMs),
    );
    expect(createClient).not.toHaveBeenCalled();
  });

  it('throws rather than generating a per-process secret when SessionSecret is absent', () => {
    delete process.env[BFF_SETTING_KEYS.SessionSecret];

    expect(() => applySession(makeApp() as unknown as Express)).toThrow(
      new InvalidSettingError(BFF_SETTING_KEYS.SessionSecret),
    );
    expect(session).not.toHaveBeenCalled();
  });

  it('uses MemoryStore when SessionStore selects it even if Redis is configured', async () => {
    process.env[BFF_SETTING_KEYS.RedisHost] = randomUUID();
    process.env[BFF_SETTING_KEYS.RedisPort] = String(newPort());

    await applySession(makeApp() as unknown as Express);

    expect(vi.mocked(session).MemoryStore).toHaveBeenCalledOnce();
    expect(createClient).not.toHaveBeenCalled();
  });

  it('logs a warning when MemoryStore is used in production', async () => {
    process.env[BFF_SETTING_KEYS.NodeEnv] = PRODUCTION_ENVIRONMENT;

    await applySession(makeApp() as unknown as Express);

    expect(logger.warn).toHaveBeenCalledWith(MEMORY_STORE_IN_PRODUCTION_WARNING);
  });

  it('creates Redis client without TLS in development', async () => {
    const host = randomUUID();
    const port = newPort();
    useRedis(host, port);

    await applySession(makeApp() as unknown as Express);

    expect(createClient).toHaveBeenCalledWith(
      expect.objectContaining({
        socket: expect.objectContaining({ host, port }),
      }),
    );
    const callArg = vi.mocked(createClient).mock.calls[0][0] as Record<string, unknown>;
    expect((callArg['socket'] as Record<string, unknown>)['tls']).toBeUndefined();
    expect(RedisStore).toHaveBeenCalledOnce();
  });

  it('creates Redis client with TLS in production', async () => {
    const host = randomUUID();
    const port = newPort();
    const password = randomUUID();
    process.env[BFF_SETTING_KEYS.NodeEnv] = PRODUCTION_ENVIRONMENT;
    useRedis(host, port);
    process.env[BFF_SETTING_KEYS.RedisPassword] = password;

    await applySession(makeApp() as unknown as Express);

    expect(createClient).toHaveBeenCalledWith(
      expect.objectContaining({
        socket: expect.objectContaining({
          host,
          port,
          tls: true,
        }),
        password,
      }),
    );
    expect(RedisStore).toHaveBeenCalledOnce();
  });

  it('bounds socket inactivity and keeps a healthy idle socket alive with the configured values', async () => {
    const tunables = useRedis(randomUUID(), newPort());

    await applySession(makeApp() as unknown as Express);

    expect(createClient).toHaveBeenCalledWith(
      expect.objectContaining({
        socket: expect.objectContaining({ socketTimeout: tunables[BFF_SETTING_KEYS.RedisSocketTimeoutMs] }),
        pingInterval: tunables[BFF_SETTING_KEYS.RedisPingIntervalMs],
      }),
    );
  });

  it('reconnects after a socket timeout, backing off to the configured cap plus jitter', async () => {
    const tunables = useRedis(randomUUID(), newPort());
    const retriesPastTheCap = tunables[BFF_SETTING_KEYS.RedisReconnectMaxDelayMs];

    await applySession(makeApp() as unknown as Express);
    emitRedisEvent(REDIS_CLIENT_EVENTS.ready);

    const delay = reconnectStrategy()(retriesPastTheCap, new Error(randomUUID()));

    expect(delay).toBeGreaterThanOrEqual(tunables[BFF_SETTING_KEYS.RedisReconnectMaxDelayMs]);
    expect(delay).toBeLessThan(tunables[BFF_SETTING_KEYS.RedisReconnectMaxDelayMs] + tunables[BFF_SETTING_KEYS.RedisReconnectJitterMs]);
  });

  it('gives up on the first failed connection before Redis has ever been ready, so startup fails instead of hanging', async () => {
    useRedis(randomUUID(), newPort());
    const connectFailure = new Error(randomUUID());

    await applySession(makeApp() as unknown as Express);

    expect(reconnectStrategy()(newMilliseconds(), connectFailure)).toBe(connectFailure);
  });

  it('sets secure=false cookie flag in development', async () => {
    const app = makeApp();

    await applySession(app as unknown as Express);

    expect(session).toHaveBeenCalledWith(
      expect.objectContaining({
        cookie: expect.objectContaining({ secure: false, httpOnly: true, sameSite: SESSION_COOKIE_SAME_SITE }),
      }),
    );
    expect(app.use).toHaveBeenCalledOnce();
  });

  it('sets secure=true cookie flag in production', async () => {
    process.env[BFF_SETTING_KEYS.NodeEnv] = PRODUCTION_ENVIRONMENT;

    await applySession(makeApp() as unknown as Express);

    expect(session).toHaveBeenCalledWith(
      expect.objectContaining({
        cookie: expect.objectContaining({ secure: true }),
      }),
    );
  });

  it('uses the provided SessionSecret', async () => {
    const secret = randomUUID();
    process.env[BFF_SETTING_KEYS.SessionSecret] = secret;

    await applySession(makeApp() as unknown as Express);

    expect(session).toHaveBeenCalledWith(
      expect.objectContaining({ secret }),
    );
  });

  it('names the session cookie with the app cookie name', async () => {
    await applySession(makeApp() as unknown as Express);

    expect(session).toHaveBeenCalledWith(
      expect.objectContaining({ name: SESSION_COOKIE_NAME }),
    );
  });

  it('logs a connection error when Redis emits an "error" event before it has ever been ready', async () => {
    useRedis(randomUUID(), newPort());

    const listeners = new Map<string, (err: unknown) => void>();
    vi.mocked(createClient).mockReturnValue({
      on: vi.fn().mockImplementation((event: string, listener: (err: unknown) => void) => {
        listeners.set(event, listener);
        return { on: vi.fn(), connect: vi.fn().mockResolvedValue(undefined) };
      }),
      connect: vi.fn().mockResolvedValue(undefined),
    } as never);

    await applySession(makeApp() as unknown as Express);

    const connectionError = new Error(randomUUID());
    listeners.get(REDIS_CLIENT_EVENTS.error)?.(connectionError);

    expect(logger.error).toHaveBeenCalledWith({ err: connectionError }, REDIS_CONNECTION_ERROR_LOG);
  });

  describe('a drop after Redis has been ready', () => {
    beforeEach(() => {
      vi.useFakeTimers();
    });

    afterEach(() => {
      vi.useRealTimers();
    });

    it('logs a warning, never an error, when the client is ready again within one socket timeout', async () => {
      const tunables = useRedis(randomUUID(), newPort());
      const [drop, repeat] = [newSocketTimeout(), newSocketTimeout()];
      await applySession(makeApp() as unknown as Express);
      emitRedisEvent(REDIS_CLIENT_EVENTS.ready);

      emitRedisEvent(REDIS_CLIENT_EVENTS.error, drop);
      emitRedisEvent(REDIS_CLIENT_EVENTS.error, repeat);
      vi.advanceTimersByTime(tunables[BFF_SETTING_KEYS.RedisSocketTimeoutMs] - 1);
      emitRedisEvent(REDIS_CLIENT_EVENTS.ready);
      vi.advanceTimersByTime(tunables[BFF_SETTING_KEYS.RedisSocketTimeoutMs]);

      expect(logger.warn).toHaveBeenCalledExactlyOnceWith({ err: drop, errors: [drop, repeat].length }, REDIS_DROP_RECONNECTED_LOG);
      expect(logger.error).not.toHaveBeenCalled();
    });

    it('logs an error when the client is not ready again within one socket timeout', async () => {
      const tunables = useRedis(randomUUID(), newPort());
      const drop = newSocketTimeout();
      await applySession(makeApp() as unknown as Express);
      emitRedisEvent(REDIS_CLIENT_EVENTS.ready);

      emitRedisEvent(REDIS_CLIENT_EVENTS.error, drop);
      vi.advanceTimersByTime(tunables[BFF_SETTING_KEYS.RedisSocketTimeoutMs]);

      expect(logger.error).toHaveBeenCalledExactlyOnceWith({ err: drop, errors: SINGLE_ERROR }, REDIS_CONNECTION_ERROR_LOG);
      expect(logger.warn).not.toHaveBeenCalled();
    });

    it('logs an error again for a later drop that also never recovers', async () => {
      const tunables = useRedis(randomUUID(), newPort());
      const [first, later] = [newSocketTimeout(), newSocketTimeout()];
      await applySession(makeApp() as unknown as Express);
      emitRedisEvent(REDIS_CLIENT_EVENTS.ready);
      emitRedisEvent(REDIS_CLIENT_EVENTS.error, first);
      vi.advanceTimersByTime(tunables[BFF_SETTING_KEYS.RedisSocketTimeoutMs]);

      emitRedisEvent(REDIS_CLIENT_EVENTS.error, later);
      vi.advanceTimersByTime(tunables[BFF_SETTING_KEYS.RedisSocketTimeoutMs]);

      expect(vi.mocked(logger.error).mock.calls).toEqual([
        [{ err: first, errors: SINGLE_ERROR }, REDIS_CONNECTION_ERROR_LOG],
        [{ err: later, errors: SINGLE_ERROR }, REDIS_CONNECTION_ERROR_LOG],
      ]);
    });
  });

  describe('ReconnectingRedisStore', () => {
    function newStore(): ReconnectingRedisStore {
      return new ReconnectingRedisStore({ client: {} });
    }

    it('retries a session read once after a connection drop and returns the second answer', async () => {
      const sid = randomUUID();
      const stored = { value: randomUUID() };
      const callback = vi.fn();
      storeGet().mockRejectedValueOnce(newSocketTimeout()).mockResolvedValueOnce(stored);

      await newStore().get(sid, callback);

      expect(storeGet().mock.calls).toEqual([[sid], [sid]]);
      expect(callback).toHaveBeenCalledExactlyOnceWith(null, stored);
    });

    it('passes a non-connection error through without a retry', async () => {
      const refusal = new Error(randomUUID());
      const callback = vi.fn();
      storeGet().mockRejectedValueOnce(refusal);

      await newStore().get(randomUUID(), callback);

      expect(storeGet()).toHaveBeenCalledOnce();
      expect(callback).toHaveBeenCalledExactlyOnceWith(refusal, null);
    });

    it('retries only once, passing the second drop through', async () => {
      const sid = randomUUID();
      const second = newSocketTimeout();
      const callback = vi.fn();
      storeGet().mockRejectedValueOnce(newSocketTimeout()).mockRejectedValueOnce(second);

      await newStore().get(sid, callback);

      expect(storeGet().mock.calls).toEqual([[sid], [sid]]);
      expect(callback).toHaveBeenCalledExactlyOnceWith(second, null);
    });

    it('retries a session touch once after a connection drop', async () => {
      const sid = randomUUID();
      const sess = {} as never;
      const callback = vi.fn();
      storeTouch().mockRejectedValueOnce(newSocketTimeout()).mockResolvedValueOnce(undefined);

      await newStore().touch(sid, sess, callback);

      expect(storeTouch().mock.calls).toEqual([[sid, sess], [sid, sess]]);
      expect(callback).toHaveBeenCalledExactlyOnceWith(null, undefined);
    });
  });

  it('rejects rather than serving when Redis cannot be reached at startup', async () => {
    useRedis(randomUUID(), newPort());
    const connectError = new Error(randomUUID());

    vi.mocked(createClient).mockReturnValue({
      on: vi.fn().mockReturnThis(),
      connect: vi.fn().mockRejectedValue(connectError),
    } as never);

    await expect(applySession(makeApp() as unknown as Express)).rejects.toBe(connectError);
  });
});
