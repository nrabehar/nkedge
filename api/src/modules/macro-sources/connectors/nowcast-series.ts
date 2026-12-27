import { z } from 'zod';

import type {
  ConnectorDescriptor,
  Observation,
  SeriesConnector,
  SeriesPreset,
} from '../connector-types';
import { parseNumber, utcDate } from '../parse-values';
import type { SourceHttp } from '../source-http';

const nowcast = (ref: string, name: string): SeriesPreset => ({
  ref,
  name: `Cleveland Fed nowcast: ${name} month over month`,
  subject: 'USD',
  kind: 'nowcast',
  unit: '%',
});

export const nowcastDescriptor: ConnectorDescriptor = {
  type: 'cleveland-nowcast',
  label: 'Cleveland Fed inflation nowcast',
  kind: 'series',
  site: 'https://www.clevelandfed.org/indicators-and-data/inflation-nowcasting',
  fields: [],
  pollSeconds: 21600,
  minIntervalMs: 5000,
  publicationLagHours: 24,
  presets: [
    nowcast('CPI', 'CPI'),
    nowcast('CORE_CPI', 'core CPI'),
    nowcast('PCE', 'PCE prices'),
    nowcast('CORE_PCE', 'core PCE prices'),
  ],
};

export const nowcastConfigSchema = z.object({});

const URL_MONTHLY =
  'https://www.clevelandfed.org/-/media/files/webcharts/inflationnowcasting/nowcast_month.json';
const SERIES: Record<string, string> = {
  CPI: 'CPI Inflation',
  CORE_CPI: 'Core CPI Inflation',
  PCE: 'PCE Inflation',
  CORE_PCE: 'Core PCE Inflation',
};
const TARGET = /^(\d{4})-(\d{1,2})$/;
const DAY = /^(\d{1,2})\/(\d{1,2})$/;
const DAY_MS = 86_400_000;

const chartSchema = z.array(
  z.object({
    chart: z.object({ subcaption: z.string() }),
    categories: z.array(
      z.object({
        category: z.array(
          z.object({
            label: z.string().optional(),
            vline: z.string().optional(),
          }),
        ),
      }),
    ),
    dataset: z.array(
      z.object({
        seriesname: z.string(),
        data: z.array(z.object({ value: z.string().optional() })),
      }),
    ),
  }),
);
type Chart = z.infer<typeof chartSchema>[number];

const latestNowcast = (chart: Chart, name: string): Observation | undefined => {
  const target = TARGET.exec(chart.chart.subcaption);
  const line = chart.dataset.find((item) => item.seriesname === name);
  if (!target || !line) return undefined;
  const year = Number(target[1]);
  const month = Number(target[2]);
  const days = (chart.categories[0]?.category ?? []).filter(
    (item) => item.vline !== 'true',
  );
  for (let at = line.data.length - 1; at >= 0; at -= 1) {
    const value = parseNumber(line.data[at]?.value);
    const day = DAY.exec(days[at]?.label ?? '');
    if (value === null || !day) continue;
    const dayMonth = Number(day[1]);
    const seen = utcDate(
      year + (dayMonth < month ? 1 : 0),
      dayMonth,
      Number(day[2]),
    );
    return {
      period: utcDate(year, month, 1),
      value,
      availableAt: new Date(seen.getTime() + DAY_MS),
    };
  }
  return undefined;
};

export class NowcastSeries implements SeriesConnector {
  readonly kind = 'series';

  constructor(private readonly http: SourceHttp) {}

  async observations(
    ref: string,
    since: Date | undefined,
  ): Promise<Observation[]> {
    const name = SERIES[ref];
    if (!name) return [];
    const charts = await this.http.json({ url: URL_MONTHLY }, chartSchema);
    return charts.flatMap((chart) => {
      const observation = latestNowcast(chart, name);
      if (!observation || (since && observation.period < since)) return [];
      return [observation];
    });
  }
}
