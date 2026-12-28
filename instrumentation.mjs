import { randomUUID } from 'node:crypto';
import { diag, DiagConsoleLogger, DiagLogLevel, metrics } from '@opentelemetry/api';
import { logs } from '@opentelemetry/api-logs';
import { registerInstrumentations } from '@opentelemetry/instrumentation';
import { getNodeAutoInstrumentations } from '@opentelemetry/auto-instrumentations-node';
import { resourceFromAttributes } from '@opentelemetry/resources';
import {
  ATTR_SERVICE_INSTANCE_ID,
  ATTR_SERVICE_NAME,
  ATTR_SERVICE_VERSION,
} from '@opentelemetry/semantic-conventions';
import { NodeTracerProvider, BatchSpanProcessor } from '@opentelemetry/sdk-trace-node';
import { MeterProvider, PeriodicExportingMetricReader } from '@opentelemetry/sdk-metrics';
import { LoggerProvider, BatchLogRecordProcessor } from '@opentelemetry/sdk-logs';
import { OTLPTraceExporter } from '@opentelemetry/exporter-trace-otlp-grpc';
import { OTLPMetricExporter } from '@opentelemetry/exporter-metrics-otlp-grpc';
import { OTLPLogExporter } from '@opentelemetry/exporter-logs-otlp-grpc';

const DEFAULT_SERVICE_NAME = 'crgolden-churches';
const DEFAULT_SERVICE_VERSION = '1.0.0';
const DEFAULT_DEPLOYMENT_ENVIRONMENT = 'development';
const PRODUCTION_ENVIRONMENT = 'production';
const DEPLOYMENT_ENVIRONMENT_ATTRIBUTE = 'deployment.environment';
const METRIC_EXPORT_INTERVAL_MS = 60_000;
const HEALTH_PATH = '/health';
const HTTP_INSTRUMENTATION = '@opentelemetry/instrumentation-http';
const FILE_SYSTEM_INSTRUMENTATION = '@opentelemetry/instrumentation-fs';

const serviceName = process.env.WEBSITE_SITE_NAME ?? DEFAULT_SERVICE_NAME;
const serviceVersion = process.env.ServiceVersion ?? DEFAULT_SERVICE_VERSION;
const deploymentEnvironment = (
  process.env.DeploymentEnvironment ??
  process.env.NODE_ENV ??
  DEFAULT_DEPLOYMENT_ENVIRONMENT
).toLowerCase();

if (process.env.NODE_ENV === PRODUCTION_ENVIRONMENT && (process.env.AlloyEndpoint === undefined || !URL.canParse(process.env.AlloyEndpoint))) {
  throw new Error("Invalid 'AlloyEndpoint'.");
}

diag.setLogger(new DiagConsoleLogger(), DiagLogLevel.WARN);

const resource = resourceFromAttributes({
  [ATTR_SERVICE_NAME]: serviceName,
  [ATTR_SERVICE_VERSION]: serviceVersion,
  [ATTR_SERVICE_INSTANCE_ID]: randomUUID(),
  [DEPLOYMENT_ENVIRONMENT_ATTRIBUTE]: deploymentEnvironment,
});

const spanProcessors = [];
if (process.env.AlloyEndpoint) {
  spanProcessors.push(new BatchSpanProcessor(new OTLPTraceExporter({ url: process.env.AlloyEndpoint })));
}

const tracerProvider = new NodeTracerProvider({ resource, spanProcessors });
tracerProvider.register();

const readers = [];
if (process.env.AlloyEndpoint) {
  readers.push(new PeriodicExportingMetricReader({
    exporter: new OTLPMetricExporter({ url: process.env.AlloyEndpoint }),
    exportIntervalMillis: METRIC_EXPORT_INTERVAL_MS,
  }));
}

const meterProvider = new MeterProvider({ resource, readers });
metrics.setGlobalMeterProvider(meterProvider);

const logProcessors = [];
if (process.env.AlloyEndpoint) {
  logProcessors.push(new BatchLogRecordProcessor(new OTLPLogExporter({ url: process.env.AlloyEndpoint })));
}

const loggerProvider = new LoggerProvider({ resource, processors: logProcessors });
logs.setGlobalLoggerProvider(loggerProvider);

if (process.env.AlloyEndpoint) {
  registerInstrumentations({
    tracerProvider,
    meterProvider,
    loggerProvider,
    instrumentations: [
      getNodeAutoInstrumentations({
        [HTTP_INSTRUMENTATION]: {
          ignoreIncomingRequestHook: (req) => req.url?.startsWith(HEALTH_PATH) ?? false,
        },
        [FILE_SYSTEM_INSTRUMENTATION]: { enabled: false },
      }),
    ],
  });
}

async function shutdown() {
  await Promise.allSettled([
    tracerProvider.shutdown(),
    meterProvider.shutdown(),
    loggerProvider.shutdown(),
  ]);
}
process.once('SIGTERM', () => void shutdown());
process.once('SIGINT', () => void shutdown());
