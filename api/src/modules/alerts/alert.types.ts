import type { AlertCondition, AlertTrigger } from './alert-conditions';

export const STOP_REASONS = [
  'paused',
  'done',
  'expired',
  'too_often',
  'script_error',
  'no_access',
  'list_removed',
] as const;
export type StopReason = (typeof STOP_REASONS)[number];

export interface AlertView {
  id: string;
  name: string;
  instrumentId: string | null;
  symbol: string | null;
  resolution: string | null;
  condition: AlertCondition;
  trigger: AlertTrigger;
  message: string;
  urgent: boolean;
  cooldownSeconds: number;
  expiresAt: string | null;
  enabled: boolean;
  stopReason: StopReason | null;
  firedCount: number;
  lastFiredAt: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface AlertOptions {
  max: number;
  active: number;
  subjects: string[];
}

export interface ImportResult {
  created: AlertView[];
  skipped: { name: string; reason: string }[];
}
