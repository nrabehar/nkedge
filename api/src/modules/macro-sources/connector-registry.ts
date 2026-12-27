import type { z } from 'zod';

import type { HostPacer } from '@core/http';
import { ConnectorError } from './connector-error';
import type { Connector, ConnectorDescriptor } from './connector-types';
import {
  BiquoteCalendar,
  biquoteCalendarConfigSchema,
  biquoteCalendarDescriptor,
} from './connectors/biquote-calendar';
import {
  BocSeries,
  bocConfigSchema,
  bocDescriptor,
} from './connectors/boc-series';
import {
  BoeSeries,
  boeConfigSchema,
  boeDescriptor,
} from './connectors/boe-series';
import {
  BojSeries,
  bojConfigSchema,
  bojDescriptor,
} from './connectors/boj-series';
import {
  CboeSeries,
  cboeConfigSchema,
  cboeDescriptor,
} from './connectors/cboe-series';
import {
  DeribitSeries,
  deribitConfigSchema,
  deribitDescriptor,
} from './connectors/deribit-series';
import {
  FundingSeries,
  fundingConfigSchema,
  fundingDescriptor,
} from './connectors/funding-series';
import {
  NowcastSeries,
  nowcastConfigSchema,
  nowcastDescriptor,
} from './connectors/nowcast-series';
import {
  StablecoinSeries,
  stablecoinConfigSchema,
  stablecoinDescriptor,
} from './connectors/stablecoin-series';
import {
  EpuSeries,
  epuConfigSchema,
  epuDescriptor,
} from './connectors/epu-series';
import {
  GprSeries,
  gprConfigSchema,
  gprDescriptor,
} from './connectors/gpr-series';
import {
  CftcSeries,
  cftcConfigSchema,
  cftcDescriptor,
  cftcManagedMoneyDescriptor,
  MANAGED_MONEY_REPORT,
} from './connectors/cftc-series';
import {
  EcbSeries,
  ecbConfigSchema,
  ecbDescriptor,
} from './connectors/ecb-series';
import {
  ForexFactoryCalendar,
  forexFactoryCalendarConfigSchema,
  forexFactoryCalendarDescriptor,
} from './connectors/forexfactory-calendar';
import {
  FredSeries,
  fredConfigSchema,
  fredDescriptor,
} from './connectors/fred-series';
import {
  KalshiSeries,
  kalshiConfigSchema,
  kalshiDescriptor,
} from './connectors/kalshi-series';
import {
  NyFedSeries,
  nyFedConfigSchema,
  nyFedDescriptor,
} from './connectors/nyfed-series';
import {
  RssDocuments,
  rssConfigSchema,
  rssDescriptor,
} from './connectors/rss-documents';
import {
  SnbSeries,
  snbConfigSchema,
  snbDescriptor,
} from './connectors/snb-series';
import {
  TradingViewCalendar,
  tradingViewCalendarConfigSchema,
  tradingViewCalendarDescriptor,
} from './connectors/tradingview-calendar';
import {
  TreasurySeries,
  treasuryConfigSchema,
  treasuryDescriptor,
} from './connectors/treasury-series';
import { SourceHttp } from './source-http';

interface Definition<T> {
  descriptor: ConnectorDescriptor;
  schema: z.ZodType<T>;
  create: (config: T, http: SourceHttp) => Connector;
}

interface Registration {
  descriptor: ConnectorDescriptor;
  problems: (config: unknown) => string[] | undefined;
  build: (config: unknown, http: SourceHttp) => Connector | undefined;
}

const register = <T>({
  descriptor,
  schema,
  create,
}: Definition<T>): Registration => ({
  descriptor,
  problems: (config) => {
    const result = schema.safeParse(config);
    return result.success
      ? undefined
      : result.error.issues.map(
          (issue) => `${issue.path.join('.')}: ${issue.message}`,
        );
  },
  build: (config, http) => {
    const result = schema.safeParse(config);
    return result.success ? create(result.data, http) : undefined;
  },
});

const REGISTRATIONS: readonly Registration[] = [
  register({
    descriptor: tradingViewCalendarDescriptor,
    schema: tradingViewCalendarConfigSchema,
    create: (config, http) => new TradingViewCalendar(config, http),
  }),
  register({
    descriptor: biquoteCalendarDescriptor,
    schema: biquoteCalendarConfigSchema,
    create: (_, http) => new BiquoteCalendar(http),
  }),
  register({
    descriptor: forexFactoryCalendarDescriptor,
    schema: forexFactoryCalendarConfigSchema,
    create: (_, http) => new ForexFactoryCalendar(http),
  }),
  register({
    descriptor: fredDescriptor,
    schema: fredConfigSchema,
    create: (config, http) => new FredSeries(config, http),
  }),
  register({
    descriptor: ecbDescriptor,
    schema: ecbConfigSchema,
    create: (_, http) => new EcbSeries(http),
  }),
  register({
    descriptor: boeDescriptor,
    schema: boeConfigSchema,
    create: (_, http) => new BoeSeries(http),
  }),
  register({
    descriptor: bocDescriptor,
    schema: bocConfigSchema,
    create: (_, http) => new BocSeries(http),
  }),
  register({
    descriptor: snbDescriptor,
    schema: snbConfigSchema,
    create: (_, http) => new SnbSeries(http),
  }),
  register({
    descriptor: bojDescriptor,
    schema: bojConfigSchema,
    create: (_, http) => new BojSeries(http),
  }),
  register({
    descriptor: nyFedDescriptor,
    schema: nyFedConfigSchema,
    create: (_, http) => new NyFedSeries(http),
  }),
  register({
    descriptor: treasuryDescriptor,
    schema: treasuryConfigSchema,
    create: (_, http) => new TreasurySeries(http),
  }),
  register({
    descriptor: cboeDescriptor,
    schema: cboeConfigSchema,
    create: (_, http) => new CboeSeries(http),
  }),
  register({
    descriptor: gprDescriptor,
    schema: gprConfigSchema,
    create: (_, http) => new GprSeries(http),
  }),
  register({
    descriptor: epuDescriptor,
    schema: epuConfigSchema,
    create: (_, http) => new EpuSeries(http),
  }),
  register({
    descriptor: fundingDescriptor,
    schema: fundingConfigSchema,
    create: (_, http) => new FundingSeries(http),
  }),
  register({
    descriptor: deribitDescriptor,
    schema: deribitConfigSchema,
    create: (_, http) => new DeribitSeries(http),
  }),
  register({
    descriptor: stablecoinDescriptor,
    schema: stablecoinConfigSchema,
    create: (_, http) => new StablecoinSeries(http),
  }),
  register({
    descriptor: nowcastDescriptor,
    schema: nowcastConfigSchema,
    create: (_, http) => new NowcastSeries(http),
  }),
  register({
    descriptor: cftcDescriptor,
    schema: cftcConfigSchema,
    create: (config, http) => new CftcSeries(config, http),
  }),
  register({
    descriptor: cftcManagedMoneyDescriptor,
    schema: cftcConfigSchema,
    create: (config, http) =>
      new CftcSeries(config, http, MANAGED_MONEY_REPORT),
  }),
  register({
    descriptor: kalshiDescriptor,
    schema: kalshiConfigSchema,
    create: (_, http) => new KalshiSeries(http),
  }),
  register({
    descriptor: rssDescriptor,
    schema: rssConfigSchema,
    create: (config, http) => new RssDocuments(config, http),
  }),
];

export const connectorDescriptors = (): readonly ConnectorDescriptor[] =>
  REGISTRATIONS.map((item) => item.descriptor);

export const connectorDescriptor = (
  type: string,
): ConnectorDescriptor | undefined =>
  REGISTRATIONS.find((item) => item.descriptor.type === type)?.descriptor;

export const configProblems = (
  type: string,
  config: unknown,
): string[] | undefined => {
  const found = REGISTRATIONS.find((item) => item.descriptor.type === type);
  if (!found) return ['unknown connector'];
  return found.problems(config);
};

export const createConnector = (
  type: string,
  config: unknown,
  pacer: HostPacer,
): Connector => {
  const found = REGISTRATIONS.find((item) => item.descriptor.type === type);
  if (!found) throw new ConnectorError(type, 'rejected', 'unknown connector');
  const connector = found.build(
    config,
    new SourceHttp(type, pacer, found.descriptor.minIntervalMs),
  );
  if (!connector) {
    throw new ConnectorError(type, 'rejected', 'invalid configuration');
  }
  return connector;
};
