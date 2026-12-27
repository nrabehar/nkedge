import { afterEach, describe, expect, it, vi } from 'vitest';
import { utils, write } from 'xlsx';

import { HostPacer } from '@core/http';
import { createConnector } from './connector-registry';
import type { SeriesConnector } from './connector-types';
import { expectedMove, moveOf } from './connectors/kalshi-series';
import { serveReplies } from './test-fetch';

const series = (type: string, config: unknown = {}): SeriesConnector => {
  const connector = createConnector(type, config, new HostPacer());
  if (connector.kind !== 'series') throw new Error('not a series');
  return connector;
};

const day = (text: string): Date => new Date(`${text}T00:00:00.000Z`);
const SINCE = day('2026-11-01');

afterEach(() => vi.restoreAllMocks());

const nowcastChart = (target: string, labels: string[], values: string[]) => ({
  chart: { subcaption: target },
  categories: [
    {
      category: [
        ...labels.slice(0, 1).map((label) => ({ label })),
        { label: 'CPI Nov', vline: 'true' },
        ...labels.slice(1).map((label) => ({ label })),
      ],
    },
  ],
  dataset: [
    {
      seriesname: 'CPI Inflation',
      data: values.map((value) => ({ value })),
    },
    {
      seriesname: 'Actual CPI Inflation',
      data: values.map(() => ({ value: '9' })),
    },
  ],
});

describe('official rate series', () => {
  it('reads ECB SDMX observations by time index', async () => {
    const seen = serveReplies({
      'data-api.ecb.europa.eu': {
        body: JSON.stringify({
          dataSets: [
            {
              series: {
                '0:0': {
                  observations: { '0': [2.75, 0], '1': [null, 0], '2': [2.5] },
                },
              },
            },
          ],
          structure: {
            dimensions: {
              observation: [
                {
                  values: [
                    { id: '2026-12-24' },
                    { id: '2026-12-25' },
                    { id: '2026-12-26' },
                  ],
                },
              ],
            },
          },
        }),
      },
    });
    const rows = await series('ecb').observations(
      'FM/D.U2.EUR.4F.KR.DFR.LEV',
      SINCE,
    );
    expect(rows).toEqual([
      { period: day('2026-12-24'), value: 2.75 },
      { period: day('2026-12-26'), value: 2.5 },
    ]);
    expect(seen[0]).toContain('/FM/D.U2.EUR.4F.KR.DFR.LEV?');
    expect(seen[0]).toContain('startPeriod=2026-11-01');
  });

  it('reads Bank of England csv and skips empty days', async () => {
    serveReplies({
      'bankofengland.co.uk': {
        body: 'DATE,IUDBEDR\n02 Nov 2026,3.75\n05 Nov 2026,4\n27 Nov 2026,\n',
      },
    });
    const rows = await series('boe').observations('IUDBEDR', SINCE);
    expect(rows).toEqual([
      { period: day('2026-11-02'), value: 3.75 },
      { period: day('2026-11-05'), value: 4 },
    ]);
  });

  it('reads Bank of Canada Valet cells by series code', async () => {
    serveReplies({
      'bankofcanada.ca': {
        body: JSON.stringify({
          observations: [
            { d: '2026-12-23', V39079: { v: '2.75' } },
            { d: '2026-12-22', V39079: { v: '' } },
          ],
        }),
      },
    });
    expect(await series('boc').observations('V39079', SINCE)).toEqual([
      { period: day('2026-12-23'), value: 2.75 },
    ]);
  });

  it('picks the SNB series by its key and keeps months after since', async () => {
    serveReplies({
      'data.snb.ch': {
        body: JSON.stringify({
          timeseries: [
            {
              metadata: { key: 'EPB@SNB.snboffzisa{LZ}' },
              values: [
                { date: '2026-10', value: 0.25 },
                { date: '2026-11', value: 0 },
              ],
            },
            {
              metadata: { key: 'EPB@SNB.snboffzisa{FG}' },
              values: [{ date: '2026-11', value: 9 }],
            },
          ],
        }),
      },
    });
    expect(await series('snb').observations('snboffzisa:LZ', SINCE)).toEqual([
      { period: day('2026-11-01'), value: 0 },
    ]);
  });

  it('reads Bank of Japan survey dates and skips gaps', async () => {
    serveReplies({
      'stat-search.boj.or.jp': {
        body: JSON.stringify({
          RESULTSET: [
            {
              VALUES: {
                SURVEY_DATES: [20261101, 20261102],
                VALUES: [null, 1.227],
              },
            },
          ],
        }),
      },
    });
    expect(await series('boj').observations('FM01/STRDCLUCON', SINCE)).toEqual([
      { period: day('2026-11-02'), value: 1.227 },
    ]);
  });

  it('reads NY Fed reference rates', async () => {
    serveReplies({
      'markets.newyorkfed.org': {
        body: JSON.stringify({
          refRates: [{ effectiveDate: '2026-12-23', percentRate: 4.14 }],
        }),
      },
    });
    expect(await series('nyfed').observations('unsecured/effr', SINCE)).toEqual(
      [{ period: day('2026-12-23'), value: 4.14 }],
    );
  });

  it('reads the Treasury yield column by its label', async () => {
    serveReplies({
      'home.treasury.gov': {
        body: 'Date,"1 Mo","2 Yr"\n12/24/2026,4.35,4.85\n10/30/2026,4.2,4.6\n',
      },
    });
    expect(await series('us-treasury').observations('2 Yr', SINCE)).toEqual([
      { period: day('2026-12-24'), value: 4.85 },
    ]);
  });

  it('reads FRED observations and drops missing dots', async () => {
    const seen = serveReplies({
      'api.stlouisfed.org': {
        body: JSON.stringify({
          observations: [
            { date: '2026-12-23', value: '4.21' },
            { date: '2026-12-24', value: '.' },
          ],
        }),
      },
    });
    const rows = await series('fred', { apiKey: 'k' }).observations(
      'DGS2',
      SINCE,
    );
    expect(rows).toEqual([{ period: day('2026-12-23'), value: 4.21 }]);
    expect(seen[0]).toContain('api_key=k');
  });

  it('refuses FRED without an api key', () => {
    expect(() => series('fred')).toThrow(/invalid configuration/);
  });
});

describe('market series', () => {
  it('reads the Cboe close column', async () => {
    serveReplies({
      'cdn.cboe.com': {
        body: 'DATE,OPEN,HIGH,LOW,CLOSE\n10/01/2026,1,1,1,1\n12/24/2026,15.68,15.69,14.69,14.82\n',
      },
    });
    expect(await series('cboe').observations('VIX', SINCE)).toEqual([
      { period: day('2026-12-24'), value: 14.82 },
    ]);
  });

  it('reads single-value Cboe files such as SKEW', async () => {
    serveReplies({
      'cdn.cboe.com': { body: 'DATE,SKEW\n12/24/2026,152.37\n' },
    });
    expect(await series('cboe').observations('SKEW', SINCE)).toEqual([
      { period: day('2026-12-24'), value: 152.37 },
    ]);
  });

  it('reads managed money from the disaggregated report', async () => {
    const seen = serveReplies({
      'publicreporting.cftc.gov': {
        body: JSON.stringify([
          {
            report_date_as_yyyy_mm_dd: '2026-12-22T00:00:00.000',
            open_interest_all: '400',
            m_money_positions_long_all: '150',
            m_money_positions_short_all: '50',
          },
        ]),
      },
    });
    const rows = await series('cftc-managed-money').observations(
      '088691',
      SINCE,
    );
    expect(rows.map((row) => row.value)).toEqual([0.25]);
    expect(seen[0]).toContain('/resource/72hh-3qpy.json');
  });

  it('reads a geopolitical risk column from the daily workbook', async () => {
    const book = utils.book_new();
    utils.book_append_sheet(
      book,
      utils.aoa_to_sheet([
        ['DAY', 'N10D', 'GPRD', 'GPRD_ACT', 'GPRD_THREAT'],
        ['20261020', 1, 90, 80, 100],
        ['20261220', 1, 120.5, 95, 140],
        ['20261221', 1, '', 96, 141],
      ]),
      'Sheet1',
    );
    const seen = serveReplies({
      'matteoiacoviello.com': {
        body: write(book, { type: 'array', bookType: 'xls' }),
      },
    });
    expect(await series('gpr').observations('GPRD', SINCE)).toEqual([
      { period: day('2026-12-20'), value: 120.5 },
    ]);
    expect(await series('gpr').observations('N10D', SINCE)).toEqual([]);
    expect(seen).toHaveLength(1);
  });

  it('reads the daily policy uncertainty csv', async () => {
    serveReplies({
      'policyuncertainty.com': {
        body: 'day,month,year,daily_policy_index\n1,10,2026,80.1\n26,12,2026,143.37\n27,12,2026,\n',
      },
    });
    expect(await series('epu').observations('US_DAILY', SINCE)).toEqual([
      { period: day('2026-12-26'), value: 143.37 },
    ]);
    expect(await series('epu').observations('UK', SINCE)).toEqual([]);
  });

  it('reads funding prints from each venue in percent', async () => {
    const seen = serveReplies({
      'fapi.binance.com': {
        body: JSON.stringify([
          {
            fundingTime: Date.parse('2026-12-26T00:00:00Z'),
            fundingRate: '0.0001',
          },
          {
            fundingTime: Date.parse('2026-12-26T08:00:00Z'),
            fundingRate: '-0.00005',
          },
        ]),
      },
      'api.bybit.com': {
        body: JSON.stringify({
          result: {
            list: [
              {
                fundingRateTimestamp: String(
                  Date.parse('2026-12-26T08:00:00Z'),
                ),
                fundingRate: '0.0002',
              },
              {
                fundingRateTimestamp: String(
                  Date.parse('2026-12-26T00:00:00Z'),
                ),
                fundingRate: '0.0001',
              },
            ],
          },
        }),
      },
      'www.okx.com': {
        body: JSON.stringify({
          data: [
            {
              fundingTime: String(Date.parse('2026-12-26T16:00:00Z')),
              fundingRate: '0.0003',
            },
          ],
        }),
      },
    });
    const funding = series('crypto-funding');
    expect(await funding.observations('binance:BTCUSDT', SINCE)).toEqual([
      { period: new Date('2026-12-26T00:00:00Z'), value: 0.01 },
      { period: new Date('2026-12-26T08:00:00Z'), value: -0.005 },
    ]);
    expect(
      (await funding.observations('bybit:BTCUSDT', SINCE)).map(
        (row) => row.value,
      ),
    ).toEqual([0.01, 0.02]);
    expect(
      (await funding.observations('okx:BTC-USDT-SWAP', SINCE)).map(
        (row) => row.value,
      ),
    ).toEqual([0.03]);
    expect(await funding.observations('kraken:BTCUSD', SINCE)).toEqual([]);
    expect(seen[0]).toContain(`startTime=${SINCE.getTime()}`);
  });

  it('keeps the daily DVOL close', async () => {
    serveReplies({
      'www.deribit.com': {
        body: JSON.stringify({
          result: {
            data: [[Date.parse('2026-12-25T00:00:00Z'), 50, 52, 49, 51.5]],
            continuation: null,
          },
        }),
      },
    });
    expect(await series('deribit').observations('BTC', SINCE)).toEqual([
      { period: day('2026-12-25'), value: 51.5 },
    ]);
  });

  it('sums stablecoins in circulation in billions', async () => {
    serveReplies({
      'stablecoins.llama.fi': {
        body: JSON.stringify([
          {
            date: String(Date.parse('2026-10-01T00:00:00Z') / 1000),
            totalCirculatingUSD: { peggedUSD: 1e9 },
          },
          {
            date: String(Date.parse('2026-12-26T00:00:00Z') / 1000),
            totalCirculatingUSD: { peggedUSD: 279e9, peggedEUR: 1e9 },
          },
        ]),
      },
    });
    expect(await series('stablecoins').observations('ALL', SINCE)).toEqual([
      { period: day('2026-12-26'), value: 280 },
    ]);
  });

  it('keeps the latest nowcast of each month with the day it was seen', async () => {
    serveReplies({
      'clevelandfed.org': {
        body: JSON.stringify([
          nowcastChart('2026-9', ['09/30', '10/01'], ['0.1', '0.2']),
          nowcastChart(
            '2026-12',
            ['12/30', '01/04', '01/05'],
            ['0.38', '0.41', ''],
          ),
        ]),
      },
    });
    expect(
      await series('cleveland-nowcast').observations('CPI', SINCE),
    ).toEqual([
      {
        period: day('2026-12-01'),
        value: 0.41,
        availableAt: new Date('2027-01-05T00:00:00.000Z'),
      },
    ]);
    expect(
      await series('cleveland-nowcast').observations('GDP', SINCE),
    ).toEqual([]);
  });

  it('turns COT positions into a net share available after publication', async () => {
    serveReplies({
      'publicreporting.cftc.gov': {
        body: JSON.stringify([
          {
            report_date_as_yyyy_mm_dd: '2026-12-21T00:00:00.000',
            open_interest_all: '1000',
            noncomm_positions_long_all: '300',
            noncomm_positions_short_all: '100',
          },
        ]),
      },
    });
    expect(await series('cftc').observations('099741', SINCE)).toEqual([
      {
        period: day('2026-12-21'),
        value: 0.2,
        availableAt: new Date('2026-12-24T21:00:00.000Z'),
      },
    ]);
  });
});

const market = (label: string, bid: string, ask: string) => ({
  event_ticker: 'E',
  close_time: '2027-01-27T18:59:00Z',
  yes_sub_title: label,
  yes_bid_dollars: bid,
  yes_ask_dollars: ask,
});

describe('policy expectations', () => {
  it('reads moves from market labels', () => {
    expect(moveOf('Hike 25bps')).toBe(25);
    expect(moveOf('Hike >25bps')).toBe(50);
    expect(moveOf('Cut 25bps')).toBe(-25);
    expect(moveOf('Fed maintains rate')).toBe(0);
  });

  it('weights moves by normalised mid prices', () => {
    expect(
      expectedMove([
        market('Hike 25bps', '0.40', '0.40'),
        market('Fed maintains rate', '0.60', '0.60'),
      ]),
    ).toBeCloseTo(10);
    expect(expectedMove([])).toBeNull();
  });

  it('reads the nth upcoming meeting', async () => {
    serveReplies({
      'api.elections.kalshi.com': {
        body: JSON.stringify({
          markets: [
            {
              event_ticker: 'MAR',
              close_time: '2027-03-17T17:59:00Z',
              yes_sub_title: 'Cut 25bps',
              last_price_dollars: '1.00',
            },
            {
              event_ticker: 'JAN',
              close_time: '2027-01-27T18:59:00Z',
              yes_sub_title: 'Hike 25bps',
              last_price_dollars: '1.00',
            },
          ],
        }),
      },
    });
    const connector = series('kalshi');
    const [next] = await connector.observations('KXFEDDECISION#1', undefined);
    const [after] = await connector.observations('KXFEDDECISION#2', undefined);
    expect(next?.value).toBe(25);
    expect(after?.value).toBe(-25);
  });
});
