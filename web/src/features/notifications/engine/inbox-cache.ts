import type { InfiniteData } from '@tanstack/react-query'

import type { InboxPage, InboxQuery, Notification } from '../api/notifications-api'

export type InboxData = InfiniteData<InboxPage, string | undefined>

const matches = (query: InboxQuery, item: Notification): boolean =>
	(!query.type || query.type === item.type) &&
	(!query.alert || query.alert === item.alertId) &&
	(!query.since || Date.parse(item.createdAt) >= Date.parse(query.since))

export const withArrival = (data: InboxData, query: InboxQuery, item: Notification): InboxData => {
	const [first, ...rest] = data.pages
	const known = data.pages.some((page) => page.items.some((one) => one.id === item.id))
	if (!first || known) return data
	const items = matches(query, item) ? [item, ...first.items] : first.items
	return { ...data, pages: [{ ...first, items, unread: first.unread + 1 }, ...rest] }
}

export const withRead = (
	data: InboxData,
	ids: ReadonlySet<string> | 'all',
	at: string | null,
): InboxData => {
	const touches = (item: Notification): boolean =>
		(ids === 'all' || ids.has(item.id)) && (item.readAt === null) === (at !== null)
	const changed = data.pages.flatMap((page) => page.items).filter(touches).length
	return {
		...data,
		pages: data.pages.map((page) => ({
			...page,
			unread:
				ids === 'all' && at
					? 0
					: Math.max(0, page.unread + (at === null ? changed : -changed)),
			items: page.items.map((item) => (touches(item) ? { ...item, readAt: at } : item)),
		})),
	}
}
