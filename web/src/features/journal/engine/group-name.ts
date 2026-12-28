import { SIDES, SOURCES } from '../api/journal-api'
import { journalCopy } from '../copy'
import type { Breakdown } from './results'

const weekday = new Intl.DateTimeFormat('en', { weekday: 'long' })

const sideName = (key: string): string => {
	const side = SIDES.find((item) => item === key)
	return side ? journalCopy.side[side] : key
}

const originName = (key: string): string => {
	const source = SOURCES.find((item) => item === key)
	if (source) return journalCopy.source[source]
	const model = key.replace(/^signal:/, '')
	return model ? `${journalCopy.source.signal}: ${model}` : journalCopy.source.signal
}

export const groupName = (by: Breakdown, key: string): string => {
	if (by === 'origin') return originName(key)
	if (by === 'side') return sideName(key)
	if (by === 'tag') return key || journalCopy.results.noTag
	if (by === 'weekday') return weekday.format(new Date(2023, 0, 1 + Number(key)))
	return by === 'hour' ? `${key.padStart(2, '0')}:00` : key
}
