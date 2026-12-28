import { viewQuerySchema, type ViewQuery } from './conditions';

interface ReadyView {
  id: string;
  query: ViewQuery;
}

const ready = (id: string, query: unknown): ReadyView => ({
  id,
  query: viewQuerySchema.parse(query),
});

export const READY_VIEWS: readonly ReadyView[] = [
  ready('movers', { sort: 'change', descending: true }),
  ready('rising', {
    conditions: [
      { kind: 'agreement', side: 'up' },
      { kind: 'average', days: 50, side: 'above' },
    ],
  }),
  ready('falling', {
    conditions: [
      { kind: 'agreement', side: 'down' },
      { kind: 'average', days: 50, side: 'below' },
    ],
  }),
  ready('economy_up', { conditions: [{ kind: 'economy', side: 'up' }] }),
  ready('economy_down', { conditions: [{ kind: 'economy', side: 'down' }] }),
  ready('calm', {
    conditions: [{ kind: 'volatility', level: 'calm' }],
    sort: 'volatility',
  }),
  ready('lively', {
    conditions: [{ kind: 'volatility', level: 'lively' }],
    sort: 'volatility',
    descending: true,
  }),
  ready('week_high', {
    conditions: [{ kind: 'extreme', period: 'week', edge: 'high' }],
    period: 'week',
  }),
  ready('week_low', {
    conditions: [{ kind: 'extreme', period: 'week', edge: 'low' }],
    period: 'week',
  }),
  ready('news_soon', {
    conditions: [{ kind: 'release', hours: 24, due: true }],
    sort: 'release',
  }),
];
