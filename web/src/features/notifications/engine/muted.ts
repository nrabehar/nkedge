import type { NotificationType, Preferences } from '../api/notifications-api'

export const APP_POPUP = 'app'

export const isWanted = (
	muted: Preferences['muted'],
	type: NotificationType,
	channel: string,
): boolean => !muted[type]?.includes(channel)

export const withWanted = (
	muted: Preferences['muted'],
	type: NotificationType,
	channel: string,
	wanted: boolean,
): Preferences['muted'] => {
	const others = (muted[type] ?? []).filter((id) => id !== channel)
	return { ...muted, [type]: wanted ? others : [...others, channel] }
}
