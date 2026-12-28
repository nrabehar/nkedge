import type { ScannerSettings } from '../settings/scanner-settings';
import type { MarketMetrics } from './snapshot.types';

export type Movement = 'calm' | 'quiet' | 'usual' | 'busy' | 'lively';

const PERCENT = 100;
const QUIET_RATIO = 0.85;
const BUSY_RATIO = 1.2;

export const movementOf = (
  volatility: MarketMetrics['volatility'],
  limits: Pick<ScannerSettings, 'calmPercent' | 'livelyPercent'>,
): Movement | null => {
  if (!volatility) return null;
  if (volatility.rank * PERCENT <= limits.calmPercent) return 'calm';
  if (volatility.rank * PERCENT >= limits.livelyPercent) return 'lively';
  if (volatility.ratio < QUIET_RATIO) return 'quiet';
  return volatility.ratio > BUSY_RATIO ? 'busy' : 'usual';
};
