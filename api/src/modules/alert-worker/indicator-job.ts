import type { Value } from '@nkedge/script';

import type { StoredBar } from './stored-prices.service';

export interface IndicatorJob {
  id: number;
  script: string;
  libraries: Record<string, string>;
  source: 'alerts' | 'orders';
  title?: string;
  params: Record<string, Value>;
  bars: StoredBar[];
  step: number;
  ticker: string;
  mintick: number;
  live: boolean;
}

export interface IndicatorEvent {
  bar: number;
  text: string;
}

export type IndicatorAnswer =
  | { id: number; ok: true; events: IndicatorEvent[] }
  | { id: number; ok: false; reason: string };
