import { z } from 'zod';

import type {
  ConnectorDescriptor,
  Observation,
  SeriesConnector,
} from '../connector-types';
import { isoDay } from '../parse-values';
import type { SourceHttp } from '../source-http';

export const ecbDescriptor: ConnectorDescriptor = {
  type: 'ecb',
  label: 'ECB Data Portal',
  kind: 'series',
  site: 'https://data.ecb.europa.eu',
  fields: [],
  pollSeconds: 3600,
  minIntervalMs: 1000,
  publicationLagHours: 48,
  historyFrom: '2015-01-01',
  presets: [
    {
      ref: 'FM/D.U2.EUR.4F.KR.DFR.LEV',
      name: 'ECB deposit facility rate',
      subject: 'EUR',
      kind: 'policy_rate',
      unit: '%',
    },
    {
      ref: 'YC/B.U2.EUR.4F.G_N_A.SV_C_YM.SR_2Y',
      name: 'Euro area 2-year government yield (AAA)',
      subject: 'EUR',
      kind: 'yield',
      unit: '%',
    },
    {
      ref: 'EST/B.EU000A2X2A25.WT',
      name: 'Euro short-term rate (€STR)',
      subject: 'EUR',
      kind: 'short_rate',
      unit: '%',
    },
  ],
};

export const ecbConfigSchema = z.object({});

const replySchema = z.object({
  dataSets: z
    .array(
      z.object({
        series: z.record(
          z.string(),
          z.object({
            observations: z.record(z.string(), z.array(z.number().nullable())),
          }),
        ),
      }),
    )
    .min(1),
  structure: z.object({
    dimensions: z.object({
      observation: z
        .array(z.object({ values: z.array(z.object({ id: z.string() })) }))
        .min(1),
    }),
  }),
});

const REF = /^([A-Z0-9_]+)\/([A-Za-z0-9_.]+)$/;

export class EcbSeries implements SeriesConnector {
  readonly kind = 'series';

  constructor(private readonly http: SourceHttp) {}

  async observations(
    ref: string,
    since: Date | undefined,
  ): Promise<Observation[]> {
    const match = REF.exec(ref);
    if (!match) return [];
    const url = new URL(
      `https://data-api.ecb.europa.eu/service/data/${match[1]}/${match[2]}`,
    );
    url.searchParams.set('format', 'jsondata');
    if (since) url.searchParams.set('startPeriod', isoDay(since));
    const reply = await this.http.json({ url: url.toString() }, replySchema);
    const times = reply.structure.dimensions.observation[0]?.values ?? [];
    const series = Object.values(reply.dataSets[0]?.series ?? {})[0];
    if (!series) return [];
    return Object.entries(series.observations).flatMap(([index, cells]) => {
      const time = times[Number(index)]?.id;
      const value = cells[0];
      if (time === undefined || value === null || value === undefined) {
        return [];
      }
      return [{ period: new Date(time), value }];
    });
  }
}
