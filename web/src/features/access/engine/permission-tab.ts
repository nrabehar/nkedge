export const PERMISSION_TABS = ['given', 'why', 'who'] as const
export type PermissionTab = (typeof PERMISSION_TABS)[number]
