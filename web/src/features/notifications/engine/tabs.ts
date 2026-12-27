export const NOTIFICATION_TABS = ['inbox', 'alerts', 'settings'] as const
export type NotificationTab = (typeof NOTIFICATION_TABS)[number]
