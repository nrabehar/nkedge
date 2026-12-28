export const HOUR_MS = 3_600_000;
export const DAY_MS = 86_400_000;

export interface PriceBar {
  time: number;
  open: number;
  high: number;
  low: number;
  close: number;
}

const SUNDAY = 0;
const SATURDAY = 6;
const weekdayOf = (time: number): number => new Date(time).getUTCDay();

export const tradingDays = (bars: readonly PriceBar[]): PriceBar[] => {
  if (bars.some((bar) => weekdayOf(bar.time) === SATURDAY)) return [...bars];
  const days: PriceBar[] = [];
  let sunday: PriceBar | undefined;
  for (const bar of bars) {
    if (weekdayOf(bar.time) === SUNDAY) {
      sunday = bar;
      continue;
    }
    const opening =
      sunday && bar.time - sunday.time <= DAY_MS ? sunday : undefined;
    days.push(
      opening
        ? {
            ...bar,
            open: opening.open,
            high: Math.max(bar.high, opening.high),
            low: Math.min(bar.low, opening.low),
          }
        : bar,
    );
    sunday = undefined;
  }
  return days;
};
