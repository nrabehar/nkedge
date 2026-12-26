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
  { name: 'CFTC positioning', connector: 'cftc', config: {} },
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
