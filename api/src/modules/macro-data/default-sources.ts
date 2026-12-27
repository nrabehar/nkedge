import type { SeriesPreset } from '#/macro-sources';

export interface SourceDefinition {
  name: string;
  connector: string;
  config: Record<string, string>;
}

const feed = (
  name: string,
  url: string,
  subject: string,
): SourceDefinition => ({
  name,
  connector: 'rss',
  config: { url, subject },
});

export const DEFAULT_SOURCES: readonly SourceDefinition[] = [
  {
    name: 'TradingView calendar',
    connector: 'tradingview-calendar',
    config: {},
  },
  { name: 'Biquote calendar', connector: 'biquote-calendar', config: {} },
  {
    name: 'Forex Factory consensus',
    connector: 'forexfactory-calendar',
    config: {},
  },
  { name: 'ECB data', connector: 'ecb', config: {} },
  { name: 'Bank of England data', connector: 'boe', config: {} },
  { name: 'Bank of Canada data', connector: 'boc', config: {} },
  { name: 'SNB data', connector: 'snb', config: {} },
  { name: 'Bank of Japan data', connector: 'boj', config: {} },
  { name: 'New York Fed rates', connector: 'nyfed', config: {} },
  { name: 'US Treasury yields', connector: 'us-treasury', config: {} },
  { name: 'Cboe volatility', connector: 'cboe', config: {} },
  { name: 'Geopolitical risk', connector: 'gpr', config: {} },
  { name: 'Policy uncertainty', connector: 'epu', config: {} },
  { name: 'Crypto funding rates', connector: 'crypto-funding', config: {} },
  { name: 'Crypto implied volatility', connector: 'deribit', config: {} },
  { name: 'Stablecoin supply', connector: 'stablecoins', config: {} },
  { name: 'Inflation nowcast', connector: 'cleveland-nowcast', config: {} },
  { name: 'CFTC positioning', connector: 'cftc', config: {} },
  { name: 'CFTC managed money', connector: 'cftc-managed-money', config: {} },
  { name: 'Kalshi Fed expectations', connector: 'kalshi', config: {} },
  feed(
    'Federal Reserve press',
    'https://www.federalreserve.gov/feeds/press_all.xml',
    'USD',
  ),
  feed(
    'Federal Reserve speeches',
    'https://www.federalreserve.gov/feeds/speeches.xml',
    'USD',
  ),
  feed('ECB press', 'https://www.ecb.europa.eu/rss/press.html', 'EUR'),
  feed(
    'Bank of England news',
    'https://www.bankofengland.co.uk/rss/news',
    'GBP',
  ),
  feed(
    'Bank of Japan news',
    'https://www.boj.or.jp/en/rss/whatsnew.xml',
    'JPY',
  ),
  feed(
    'Bank of Canada press',
    'https://www.bankofcanada.ca/content_type/press-releases/feed/',
    'CAD',
  ),
  feed('SNB press', 'https://www.snb.ch/public/en/rss/pressrel', 'CHF'),
  feed('RBNZ news', 'https://www.rbnz.govt.nz/feeds/news', 'NZD'),
];

interface ExistingSource {
  name: string;
  connector: string;
  config: unknown;
}

const sameSetup = (
  definition: SourceDefinition,
  source: ExistingSource,
): boolean => {
  if (source.connector !== definition.connector) return false;
  const config =
    typeof source.config === 'object' && source.config !== null
      ? Object.entries(source.config)
      : [];
  const wanted = Object.entries(definition.config);
  return (
    config.length === wanted.length &&
    wanted.every(([key, value]) =>
      config.some(([other, saved]) => other === key && saved === value),
    )
  );
};

export const missingDefaults = (
  defaults: readonly SourceDefinition[],
  installed: readonly string[],
  existing: readonly ExistingSource[],
): SourceDefinition[] =>
  defaults.filter(
    (definition) =>
      !installed.includes(definition.name) &&
      !existing.some(
        (source) =>
          source.name === definition.name || sameSetup(definition, source),
      ),
  );

export interface SourceSeries {
  id: string;
  connector: string;
  refs: readonly string[];
}

export interface PresetToAdd {
  sourceId: string;
  preset: SeriesPreset;
}

const presetKey = (connector: string, ref: string): string =>
  `${connector}:${ref}`;

export const presetKeys = (
  sources: readonly SourceSeries[],
  presetsOf: (connector: string) => readonly SeriesPreset[],
): string[] => [
  ...new Set(
    sources.flatMap((source) =>
      presetsOf(source.connector).map((preset) =>
        presetKey(source.connector, preset.ref),
      ),
    ),
  ),
];

export const missingPresets = (
  sources: readonly SourceSeries[],
  presetsOf: (connector: string) => readonly SeriesPreset[],
  installed: readonly string[],
): PresetToAdd[] =>
  sources.flatMap((source) =>
    presetsOf(source.connector)
      .filter(
        (preset) =>
          !installed.includes(presetKey(source.connector, preset.ref)) &&
          !source.refs.includes(preset.ref),
      )
      .map((preset) => ({ sourceId: source.id, preset })),
  );
