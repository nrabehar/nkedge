import { DAY_MS, HOUR_MS } from '../snapshot/price-bar';
import { hourOfWeek } from './market-profile';

export type TradingState = 'open' | 'closed' | 'late';

export interface TradingClock {
  state: TradingState;
  opensAt: string | null;
}

const MINUTE_MS = 60_000;
const HOURS_AHEAD = 168;

export const tradingClock = (
  now: number,
  asOf: number,
  openHours: readonly number[],
  lateMinutes: number,
): TradingClock => {
  if (now - asOf <= lateMinutes * MINUTE_MS)
    return { state: 'open', opensAt: null };
  const slots = new Set(openHours);
  if (slots.size === 0)
    return {
      state: now - asOf > 4 * DAY_MS ? 'late' : 'closed',
      opensAt: null,
    };
  if (slots.has(hourOfWeek(now))) return { state: 'late', opensAt: null };
  const start = Math.floor(now / HOUR_MS) * HOUR_MS;
  for (let ahead = 1; ahead <= HOURS_AHEAD; ahead += 1) {
    const at = start + ahead * HOUR_MS;
    if (slots.has(hourOfWeek(at)))
      return { state: 'closed', opensAt: new Date(at).toISOString() };
  }
  return { state: 'closed', opensAt: null };
};
