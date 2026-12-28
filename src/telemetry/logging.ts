import type { Request, Response, NextFunction } from 'express';
import pino, { type Logger, type StreamEntry } from 'pino';
import pinoElasticsearch from 'pino-elasticsearch';
import { BFF_SETTING_KEYS, requiredSetting, requiredUrlSetting } from '../bff/settings';
import { RESPONSE_FINISHED_EVENT } from './span-route-name';

export const LOG_INDEX = 'logs-app-churches';

export const HEALTH_PATH = '/health';

export const LOG_FIELDS = {
  serviceName: 'service.name',
  statusCode: 'http.response.status_code',
  durationMs: 'event.duration_ms',
  level: 'log.level',
} as const;

export const ELASTICSEARCH_CONNECTION_ERROR_LOG = '[logging] Elasticsearch connection error';

export const ELASTICSEARCH_INSERT_ERROR_LOG = '[logging] Elasticsearch insert error';

const DEFAULT_SERVICE_NAME = 'crgolden-churches';

const ELASTICSEARCH_MAJOR_VERSION = 8;

const APPEND_ONLY_OPERATION = 'create';

const FLUSH_AT_BYTES = 1000;

const LOWEST_SHIPPED_LEVEL = 'warn';

const MESSAGE_FIELD = 'message';

const serviceName = process.env[BFF_SETTING_KEYS.WebsiteSiteName] ?? DEFAULT_SERVICE_NAME;

const LEVEL_NAMES: Record<string, string> = {
  trace: 'Verbose',
  debug: 'Debug',
  info: 'Information',
  warn: 'Warning',
  error: 'Error',
  fatal: 'Fatal',
};

function buildLogger(): Logger {
  const streams: StreamEntry[] = [{ stream: pino.destination(1) }];

  if (process.env[BFF_SETTING_KEYS.ElasticsearchNode] !== undefined) {
    const streamToElastic = pinoElasticsearch({
      node: requiredUrlSetting(BFF_SETTING_KEYS.ElasticsearchNode).toString(),
      auth: {
        username: requiredSetting(BFF_SETTING_KEYS.ElasticsearchUsername),
        password: requiredSetting(BFF_SETTING_KEYS.ElasticsearchPassword),
      },
      index: LOG_INDEX,
      esVersion: ELASTICSEARCH_MAJOR_VERSION,
      opType: APPEND_ONLY_OPERATION,
      flushBytes: FLUSH_AT_BYTES,
    });

    streamToElastic.on('error', (err) =>
      logger.error({ err }, ELASTICSEARCH_CONNECTION_ERROR_LOG),
    );
    streamToElastic.on('insertError', (err) =>
      logger.error({ err }, ELASTICSEARCH_INSERT_ERROR_LOG),
    );

    streams.push({ stream: streamToElastic, level: LOWEST_SHIPPED_LEVEL });
  }

  return pino(
    {
      base: { [LOG_FIELDS.serviceName]: serviceName },
      messageKey: MESSAGE_FIELD,
      timestamp: pino.stdTimeFunctions.isoTime,
      formatters: {
        level: (label) => ({ [LOG_FIELDS.level]: LEVEL_NAMES[label] ?? label }),
      },
    },
    pino.multistream(streams),
  );
}

const logger: Logger = buildLogger();

export { logger };

export function requestLogger(req: Request, res: Response, next: NextFunction): void {
  if (req.url.startsWith(HEALTH_PATH)) {
    next();
    return;
  }

  const start = Date.now();
  res.on(RESPONSE_FINISHED_EVENT, () => {
    logger.info({
      method: req.method,
      path: req.originalUrl,
      [LOG_FIELDS.statusCode]: res.statusCode,
      [LOG_FIELDS.durationMs]: Date.now() - start,
    });
  });
  next();
}
