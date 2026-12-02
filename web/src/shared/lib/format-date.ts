import { i18n } from '@/shared/i18n/instance'

const sameYear = (value: Date, timeZone?: string) => {
	const year = (date: Date) =>
		new Intl.DateTimeFormat('en', { year: 'numeric', timeZone }).format(date)
	return year(value) === year(new Date())
}

export const formatDateTime = (value: string, timeZone?: string) => {
	const date = new Date(value)
	return new Intl.DateTimeFormat(i18n.language, {
		year: sameYear(date, timeZone) ? undefined : 'numeric',
		month: 'short',
		day: 'numeric',
		hour: '2-digit',
		minute: '2-digit',
		hourCycle: 'h23',
		timeZone,
	}).format(date)
}
