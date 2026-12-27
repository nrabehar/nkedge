import { z } from 'zod';

import type {
  ConnectorDescriptor,
  Observation,
  SeriesConnector,
  SeriesPreset,
} from '../connector-types';
import { isoDay, parseNumber } from '../parse-values';
import type { SourceHttp } from '../source-http';

const MS_PER_HOUR = 3_600_000;
const PUBLICATION_DELAY_HOURS = 3 * 24 + 21;

const position = (
  ref: string,
  subject: string,
  market: string,
  crowd = 'speculative',
): SeriesPreset => ({
  ref,
  name: `${market} ${crowd} net position (share of open interest)`,
  subject,
  kind: 'positioning',
  unit: 'ratio',
});

const appTokenField = {
  key: 'appToken',
  label: 'Socrata app token (optional)',
  secret: true,
  required: false,
};

export const cftcDescriptor: ConnectorDescriptor = {
  type: 'cftc',
  label: 'CFTC Commitments of Traders',
  kind: 'series',
  site: 'https://publicreporting.cftc.gov',
  fields: [appTokenField],
  pollSeconds: 3600,
  minIntervalMs: 1500,
  publicationLagHours: PUBLICATION_DELAY_HOURS,
  historyFrom: '2015-01-01',
  presets: [
    position('099741', 'EUR', 'Euro FX'),
    position('096742', 'GBP', 'British pound'),
    position('097741', 'JPY', 'Japanese yen'),
    position('092741', 'CHF', 'Swiss franc'),
    position('090741', 'CAD', 'Canadian dollar'),
    position('232741', 'AUD', 'Australian dollar'),
    position('112741', 'NZD', 'New Zealand dollar'),
    position('098662', 'USD', 'US dollar index'),
    position('088691', 'XAU', 'Gold'),
    position('084691', 'XAG', 'Silver'),
    position('067651', 'WTI', 'WTI crude oil'),
    position('13874A', 'SPX', 'S&P 500 E-mini'),
    position('209742', 'NDX', 'Nasdaq 100 E-mini'),
    position('133741', 'BTC', 'Bitcoin'),
  ],
};

export const cftcManagedMoneyDescriptor: ConnectorDescriptor = {
  ...cftcDescriptor,
  type: 'cftc-managed-money',
  label: 'CFTC managed money (disaggregated)',
  presets: [
    position('088691', 'XAU', 'Gold', 'managed money'),
    position('084691', 'XAG', 'Silver', 'managed money'),
    position('076651', 'XPT', 'Platinum', 'managed money'),
    position('075651', 'XPD', 'Palladium', 'managed money'),
    position('085692', 'XCU', 'Copper', 'managed money'),
    position('067651', 'WTI', 'WTI crude oil', 'managed money'),
    position('023651', 'NATGAS', 'Natural gas', 'managed money'),
  ],
};

export const cftcConfigSchema = z.object({
  appToken: z.string().optional(),
});
type CftcConfig = z.infer<typeof cftcConfigSchema>;

export interface CftcReport {
  dataset: string;
  long: string;
  short: string;
}

const LEGACY_REPORT: CftcReport = {
  dataset: '6dca-aqww',
  long: 'noncomm_positions_long_all',
  short: 'noncomm_positions_short_all',
};

export const MANAGED_MONEY_REPORT: CftcReport = {
  dataset: '72hh-3qpy',
  long: 'm_money_positions_long_all',
  short: 'm_money_positions_short_all',
};

const rowSchema = z
  .object({
    report_date_as_yyyy_mm_dd: z.string(),
    open_interest_all: z.string(),
  })
  .catchall(z.unknown());
type CftcRow = z.infer<typeof rowSchema>;

const field = (row: CftcRow, key: string): string | null => {
  const value = row[key];
  return typeof value === 'string' ? value : null;
};

const CODE = /^[0-9A-Z]{6}$/;
const SINCE_DEFAULT = new Date(Date.UTC(2015, 0, 1));
const PAGE = 5000;

const netShare = (row: CftcRow, report: CftcReport): number | null => {
  const open = parseNumber(row.open_interest_all);
  const long = parseNumber(field(row, report.long));
  const short = parseNumber(field(row, report.short));
  if (open === null || long === null || short === null || open <= 0) {
    return null;
  }
  return (long - short) / open;
};

export class CftcSeries implements SeriesConnector {
  readonly kind = 'series';

  constructor(
    private readonly config: CftcConfig,
    private readonly http: SourceHttp,
    private readonly report: CftcReport = LEGACY_REPORT,
  ) {}

  async observations(
    ref: string,
    since: Date | undefined,
  ): Promise<Observation[]> {
    if (!CODE.test(ref)) return [];
    const url = new URL(
      `https://publicreporting.cftc.gov/resource/${this.report.dataset}.json`,
    );
    url.searchParams.set(
      '$where',
      `cftc_contract_market_code='${ref}' AND report_date_as_yyyy_mm_dd >= '${isoDay(since ?? SINCE_DEFAULT)}'`,
    );
    url.searchParams.set('$order', 'report_date_as_yyyy_mm_dd ASC');
    url.searchParams.set('$limit', String(PAGE));
    const rows = await this.http.json(
      {
        url: url.toString(),
        headers: this.config.appToken
          ? { 'X-App-Token': this.config.appToken }
          : {},
      },
      z.array(rowSchema),
    );
    return rows.flatMap((row) => {
      const value = netShare(row, this.report);
      if (value === null) return [];
      const period = new Date(
        `${row.report_date_as_yyyy_mm_dd.slice(0, 10)}T00:00:00Z`,
      );
      return [
        {
          period,
          value,
          availableAt: new Date(
            period.getTime() + PUBLICATION_DELAY_HOURS * MS_PER_HOUR,
          ),
        },
      ];
    });
  }
}
