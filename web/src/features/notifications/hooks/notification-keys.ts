import type { InboxQuery } from '../api/notifications-api'

const ROOT = 'notifications'

export const notificationKeys = {
	alerts: [ROOT, 'alerts'],
	alertList: (instrumentId?: string) => [ROOT, 'alerts', 'list', instrumentId ?? 'all'],
	alertOptions: [ROOT, 'alerts', 'options'],
	inboxes: [ROOT, 'inbox'],
	inbox: (query: InboxQuery) => [ROOT, 'inbox', query],
	deliveries: [ROOT, 'deliveries'],
	preferences: [ROOT, 'preferences'],
	channels: [ROOT, 'channels'],
	channelList: [ROOT, 'channels', 'list'],
	channelOptions: [ROOT, 'channels', 'options'],
	admin: [ROOT, 'admin'],
	adminSettings: [ROOT, 'admin', 'settings'],
	adminSenders: [ROOT, 'admin', 'senders'],
	markets: [ROOT, 'markets'],
	lastPrice: (instrumentId: string) => [ROOT, 'last-price', instrumentId],
} as const
