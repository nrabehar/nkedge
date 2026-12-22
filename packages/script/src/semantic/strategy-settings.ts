export const SIZINGS = ['percent', 'units', 'cash'] as const;
export const ALLOWS = ['both', 'long', 'short'] as const;
export const FILLS = ['nextOpen', 'close'] as const;

export type Sizing = (typeof SIZINGS)[number];
type Allow = (typeof ALLOWS)[number];
export type Fill = (typeof FILLS)[number];

export interface StrategySettings {
  capital: number;
  commission: number;
  slippage: number;
  size: number;
  sizing: Sizing;
  pyramiding: number;
  leverage: number;
  fill: Fill;
  allow: Allow;
  maxDrawdown: number;
  maxDailyLoss: number;
  maxLossStreak: number;
  maxDailyOrders: number;
  maintenance: number;
}

export const DEFAULT_STRATEGY: StrategySettings = {
  capital: 10_000,
  commission: 0,
  slippage: 0,
  size: 100,
  sizing: 'percent',
  pyramiding: 1,
  leverage: 1,
  fill: 'nextOpen',
  allow: 'both',
  maxDrawdown: 0,
  maxDailyLoss: 0,
  maxLossStreak: 0,
  maxDailyOrders: 0,
  maintenance: 0,
};
