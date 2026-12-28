import { z } from 'zod'

import type { CalendarEntry } from '../api/economy-api'

export const ECONOMY_TABS = ['calendar', 'news', 'guide'] as const

export const economySearchSchema = z.object({
	tab: z.enum(ECONOMY_TABS).optional().catch(undefined),
	week: z.number().int().min(-520).max(26).optional().catch(undefined),
	level: z.number().int().min(1).max(3).optional().catch(undefined),
	market: z.string().max(64).optional().catch(undefined),
	place: z.string().max(12).optional().catch(undefined),
	release: z.string().max(64).optional().catch(undefined),
})
export type EconomySearch = z.infer<typeof economySearchSchema>

export const weekOf = (now: number, offset: number): { from: Date; to: Date } => {
	const today = new Date(now)
	const monday = today.getDate() - ((today.getDay() + 6) % 7) + offset * 7
	const at = (day: number) => new Date(today.getFullYear(), today.getMonth(), day)
	return { from: at(monday), to: at(monday + 7) }
}

export type CalendarDay = { at: Date; entries: CalendarEntry[] }

export const daysOf = (entries: readonly CalendarEntry[]): CalendarDay[] => {
	const days = new Map<number, CalendarDay>()
	for (const entry of entries) {
		const time = new Date(entry.scheduledAt)
		const at = new Date(time.getFullYear(), time.getMonth(), time.getDate())
		const day = days.get(at.getTime())
		if (day) day.entries.push(entry)
		else days.set(at.getTime(), { at, entries: [entry] })
	}
	return [...days.values()].toSorted((a, b) => a.at.getTime() - b.at.getTime())
}

export const nextOf = (entries: readonly CalendarEntry[], now: number): CalendarEntry | undefined =>
	entries
		.filter(({ scheduledAt }) => Date.parse(scheduledAt) >= now)
		.toSorted((a, b) => Date.parse(a.scheduledAt) - Date.parse(b.scheduledAt))[0]

const CODE = /^[A-Z]{3}$/
const WORD = /^[a-z]{2,}$/
const SYMBOL = /^[A-Z]{0,2}[$£€¥]$/

export const figureText = (value: number | null, unit: string | null): string => {
	if (value === null) return '–'
	const text = Math.abs(value).toLocaleString('en-US', { maximumFractionDigits: 3 })
	const sign = value < 0 ? '−' : ''
	if (!unit || (WORD.test(unit) && unit !== 'percent')) return `${sign}${text}`
	if (unit === 'percent') return `${sign}${text}%`
	if (SYMBOL.test(unit)) return `${sign}${unit}${text}`
	return `${sign}${text}${CODE.test(unit) ? ' ' : ''}${unit}`
}

export const toneOf = (score: number): 'firm' | 'neutral' | 'soft' =>
	score >= 0.15 ? 'firm' : score <= -0.15 ? 'soft' : 'neutral'
