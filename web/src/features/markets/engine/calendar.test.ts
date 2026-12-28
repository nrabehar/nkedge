import { describe, expect, it } from 'vitest'

import type { CalendarEntry } from '../api/economy-api'
import { daysOf, figureText, nextOf, toneOf, weekOf } from './calendar'

const entry = (id: string, at: Date) =>
	({ id, scheduledAt: at.toISOString() }) as unknown as CalendarEntry

describe('calendar', () => {
	it('starts the week on Monday, even on a Sunday', () => {
		const sunday = new Date(2026, 11, 27, 22).getTime()
		expect(weekOf(sunday, 0).from).toEqual(new Date(2026, 11, 21))
		expect(weekOf(sunday, 1).from).toEqual(new Date(2026, 11, 28))
		expect(weekOf(sunday, 1).to).toEqual(new Date(2027, 0, 4))
	})

	it('groups by local day, in order', () => {
		const days = daysOf([
			entry('b', new Date(2026, 11, 29, 8)),
			entry('a', new Date(2026, 11, 28, 23, 30)),
			entry('c', new Date(2026, 11, 29, 9)),
		])
		expect(days.map((day) => day.entries.map(({ id }) => id))).toEqual([['a'], ['b', 'c']])
	})

	it('finds the next one', () => {
		const entries = [entry('late', new Date(3000)), entry('soon', new Date(2000))]
		expect(nextOf(entries, 1500)?.id).toBe('soon')
		expect(nextOf(entries, 4000)).toBeUndefined()
	})

	it('writes figures with their unit', () => {
		expect(figureText(-0.25, '%')).toBe('−0.25%')
		expect(figureText(210, 'K')).toBe('210K')
		expect(figureText(4.2, 'USD')).toBe('4.2 USD')
		expect(figureText(0.7, 'percent')).toBe('0.7%')
		expect(figureText(-14.013, '£')).toBe('−£14.013')
		expect(figureText(168.6, 'position')).toBe('168.6')
		expect(figureText(null, '%')).toBe('–')
	})

	it('reads a faint tone as neutral', () => {
		expect([0.5, 0.05, -0.4].map(toneOf)).toEqual(['firm', 'neutral', 'soft'])
	})
})
