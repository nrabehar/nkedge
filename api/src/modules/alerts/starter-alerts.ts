import type { CreateAlert } from './alert-conditions';

const shared = {
  instrumentId: null,
  resolution: null,
  trigger: 'always',
  message: '',
  urgent: false,
  cooldownSeconds: 0,
  expiresAt: null,
  enabled: true,
} as const;

export const STARTER_ALERTS: readonly CreateAlert[] = [
  {
    ...shared,
    name: 'New and closed signals',
    condition: { kind: 'signal', events: 'both', side: 'any' },
  },
  {
    ...shared,
    name: 'Important economic releases',
    condition: {
      kind: 'release',
      minutes: 15,
      minImportance: 3,
      subjects: [],
    },
  },
  {
    ...shared,
    name: 'Prices stopped arriving',
    condition: { kind: 'silence', minutes: 15 },
  },
];
