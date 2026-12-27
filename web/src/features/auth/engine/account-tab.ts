export const ACCOUNT_TABS = ['profile', 'signin', 'tokens', 'activity'] as const
export type AccountTab = (typeof ACCOUNT_TABS)[number]
