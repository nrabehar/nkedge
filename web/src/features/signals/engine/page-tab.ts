export const SIGNAL_TABS = ['models', 'tracks', 'rules'] as const
export type SignalTab = (typeof SIGNAL_TABS)[number]
