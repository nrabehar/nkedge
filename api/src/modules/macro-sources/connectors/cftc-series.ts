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
): SeriesPreset => ({
  ref,
  name: `${market} speculative net position (share of open interest)`,
  subject,
  kind: 'positioning',
  unit: 'ratio',
});

export const cftcDescriptor: ConnectorDescriptor = {
  type: 'cftc',
  label: 'CFTC Commitments of Traders',
  kind: 'series',
  site: 'https://publicreporting.cftc.gov',
  fields: [
    {
      key: 'appToken',
      label: 'Socrata app token (optional)',
      secret: true,
      required: false,
    },
  ],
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

export const cftcConfigSchema = z.object({
  appToken: z.string().optional(),
});
type CftcConfig = z.infer<typeof cftcConfigSchema>;

const rowSchema = z.object({
  report_date_as_yyyy_mm_dd: z.string(),
  open_interest_all: z.string(),
  noncomm_positions_long_all: z.string(),
  noncomm_positions_short_all: z.string(),
});

const CODE = /^[0-9A-Z]{6}$/;
const SINCE_DEFAULT = new Date(Date.UTC(2015, 0, 1));
const PAGE = 5000;

const netShare = (row: z.infer<typeof rowSchema>): number | null => {
  const open = parseNumber(row.open_interest_all);
  const long = parseNumber(row.noncomm_positions_long_all);
  const short = parseNumber(row.noncomm_positions_short_all);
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
  ) {}

  async observations(
    ref: string,
    since: Date | undefined,
  ): Promise<Observation[]> {
    if (!CODE.test(ref)) return [];
    const url = new URL(
      'https://publicreporting.cftc.gov/resource/6dca-aqww.json',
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
      const value = netShare(row);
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
