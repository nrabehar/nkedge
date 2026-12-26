import { afterEach, describe, expect, it, vi } from 'vitest';

import { HostPacer } from '@core/http';
import { createConnector } from './connector-registry';
import type { CalendarConnector } from './connector-types';
import { serveReplies } from './test-fetch';

const calendar = (type: string, config: unknown = {}): CalendarConnector => {
  const connector = createConnector(type, config, new HostPacer());
  if (connector.kind !== 'calendar') throw new Error('not a calendar');
  return connector;
};

const FROM = new Date('2026-12-15T00:00:00Z');
const TO = new Date('2026-12-16T00:00:00Z');

afterEach(() => vi.restoreAllMocks());

describe('TradingView calendar', () => {
  it('normalises events and keeps their ticker as code', async () => {
    const seen = serveReplies({
      'economic-calendar.tradingview.com': {
        body: JSON.stringify({
          status: 'ok',
          result: [
            {
              id: '1',
              title: 'PPI MoM',
              country: 'US',
              ticker: 'ECONOMICS:USPPIMM',
              date: '2026-12-15T13:30:00.000Z',
              period: 'Nov',
              unit: '%',
              importance: 1,
              actual: -0.1,
              forecast: -0.2,
              previous: 0.1,
            },
            {
              id: '2',
              title: 'Unknown place',
              country: 'ZZ',
              date: '2026-12-15T13:30:00.000Z',
              importance: -1,
            },
          ],
        }),
      },
    });
    const events = await calendar('tradingview-calendar').events(FROM, TO);
    expect(events).toEqual([
      {
        externalId: '1',
        code: 'ECONOMICS:USPPIMM',
        title: 'PPI MoM',
        subject: 'USD',
        importance: 3,
        scheduledAt: new Date('2026-12-15T13:30:00.000Z'),
        period: 'Nov',
        unit: '%',
        actual: -0.1,
        forecast: -0.2,
        previous: 0.1,
      },
    ]);
    expect(seen[0]).toContain('countries=US%2CEU');
  });

  it('reports a malformed reply as invalid', async () => {
    serveReplies({
      'economic-calendar.tradingview.com': { body: '{"status":"error"}' },
    });
    await expect(
      calendar('tradingview-calendar').events(FROM, TO),
    ).rejects.toMatchObject({ kind: 'invalid_response' });
  });
});

describe('Biquote calendar', () => {
  it('skips holidays and prefers the revised previous value', async () => {
    serveReplies({
      'biquote.io': {
        body: JSON.stringify([
          {
            id: 'b:1',
            eventId: 'b:gb:inflation-rate',
            time: '2026-12-16T07:00:00Z',
            period: '2026-11-01T00:00:00Z',
            currency: 'GBP',
            name: 'Inflation Rate YoY',
            importance: 'high',
            type: 'indicator',
            unit: 'percent',
            actual: 3.6,
            forecast: 3.7,
            previous: 3.6,
            revisedPrevious: 3.5,
          },
          {
            id: 'a:2',
            eventId: 'a:holiday',
            time: '2026-12-16T00:00:00Z',
            currency: 'ZAR',
            name: 'Day of Reconciliation',
            importance: 'none',
            type: 'holiday',
          },
        ]),
      },
    });
    const events = await calendar('biquote-calendar').events(FROM, TO);
    expect(events).toHaveLength(1);
    expect(events[0]).toMatchObject({
      code: 'b:gb:inflation-rate',
      subject: 'GBP',
      importance: 3,
      period: '2026-11-01',
      previous: 3.5,
    });
  });
});

describe('Biquote calendar windows', () => {
  it('never asks for a window that starts and ends on the same day', async () => {
    const seen = serveReplies({ 'biquote.io': { body: '[]' } });
    await calendar('biquote-calendar').events(
      new Date('2026-10-01T00:00:00Z'),
      new Date('2026-10-01T22:14:00Z'),
    );
    expect(seen[0]).toContain('from=2026-10-01&to=2026-10-02');
  });
});

describe('Forex Factory calendar', () => {
  it('reads consensus values and keeps only the requested window', async () => {
    serveReplies({
      'nfs.faireconomy.media': {
        body: JSON.stringify([
          {
            title: 'CPI m/m',
            country: 'USD',
            date: '2026-12-15T08:30:00-05:00',
            impact: 'High',
            forecast: '0.3%',
            previous: '0.2%',
          },
          {
            title: 'Bank Holiday',
            country: 'GBP',
            date: '2026-12-15T03:00:00-05:00',
            impact: 'Holiday',
          },
          {
            title: 'Later',
            country: 'EUR',
            date: '2026-12-18T08:30:00-05:00',
            impact: 'Low',
          },
        ]),
      },
    });
    const events = await calendar('forexfactory-calendar').events(FROM, TO);
    expect(events).toEqual([
      {
        externalId: 'USD:CPI m/m@2026-12-15T13:30:00.000Z',
        code: 'USD:CPI m/m',
        title: 'CPI m/m',
        subject: 'USD',
        importance: 3,
        scheduledAt: new Date('2026-12-15T13:30:00.000Z'),
        period: null,
        unit: '%',
        actual: null,
        forecast: 0.3,
        previous: 0.2,
      },
    ]);
  });

  it('cools the host down after a 429 and refuses until it may retry', async () => {
    const seen = serveReplies({
      'nfs.faireconomy.media': {
        status: 429,
        body: '',
        headers: { 'retry-after': '300' },
      },
    });
    const connector = calendar('forexfactory-calendar');
    await expect(connector.events(FROM, TO)).rejects.toMatchObject({
      kind: 'rate_limited',
    });
    const calls = seen.length;
    await expect(connector.events(FROM, TO)).rejects.toMatchObject({
      kind: 'rate_limited',
    });
    expect(seen.length).toBe(calls);
  });
});
