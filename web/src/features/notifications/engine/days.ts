import type { Notification } from '../api/notifications-api'
import { notificationsCopy } from '../copy'

const copy = notificationsCopy.inbox

type Day = { key: string; label: string; items: Notification[] }

const dayKey = (date: Date): string => date.toDateString()

const labelOf = (date: Date, now: Date): string => {
	const yesterday = new Date(now)
	yesterday.setDate(now.getDate() - 1)
	if (dayKey(date) === dayKey(now)) return copy.today
	if (dayKey(date) === dayKey(yesterday)) return copy.yesterday
	return new Intl.DateTimeFormat('en', {
		weekday: 'long',
		day: 'numeric',
		month: 'long',
		...(date.getFullYear() === now.getFullYear() ? {} : { year: 'numeric' }),
	}).format(date)
}

export const groupByDay = (items: readonly Notification[], now: Date): Day[] => {
	const days: Day[] = []
	for (const item of items) {
		const date = new Date(item.createdAt)
		const key = dayKey(date)
		const last = days.at(-1)
		if (last?.key === key) last.items.push(item)
		else days.push({ key, label: labelOf(date, now), items: [item] })
	}
	return days
}
