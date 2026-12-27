export const SIGNAL_STATES = [
  'pending',
  'open',
  'closed',
  'cancelled',
  'withdrawn',
  'abandoned',
] as const;

export type SignalState = (typeof SIGNAL_STATES)[number];

export const ACTIVE_STATES: readonly SignalState[] = ['pending', 'open'];

const TRACK_STATUSES = [
  'qualifying',
  'waiting',
  'rejected',
  'trial',
  'live',
  'suspended',
  'failed',
  'retired',
] as const;

export type TrackStatus = (typeof TRACK_STATUSES)[number];

const RUNNING_STATUSES = ['trial', 'live', 'suspended'] as const;

export type RunningStatus = (typeof RUNNING_STATUSES)[number];

export const runningStatus = (status: string): RunningStatus | undefined =>
  RUNNING_STATUSES.find((known) => known === status);
