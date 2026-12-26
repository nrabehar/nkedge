import type { StrategySettings } from '@nkedge/script';

export const signalStrategy = (
  declared: StrategySettings | undefined,
  costPercent: number,
): Partial<StrategySettings> => ({
  fill: 'close',
  commission: (declared?.commission ?? 0) + costPercent,
  maxDrawdown: 0,
  maxDailyLoss: 0,
  maintenance: 0,
});
