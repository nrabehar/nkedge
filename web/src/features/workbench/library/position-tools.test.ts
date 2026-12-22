import { analyze, run } from '@nkedge/script'
import type { Candle } from '@nkedge/script'
import { describe, expect, it } from 'vitest'

import { BUNDLED_TOOLS } from './bundled-library'

const START = Date.UTC(2026, 0, 1)
const HOUR = 3_600_000

const series = (closes: readonly number[]): Candle[] =>
	closes.map((close, index) => ({
		time: START + index * HOUR,
		open: close,
		high: close + 0.5,
		low: close - 0.5,
		close,
		volume: 1000,
	}))

const play = (
	id: string,
	closes: readonly number[],
	levels: [number, number],
	end = START + 30 * HOUR,
) => {
	const found = BUNDLED_TOOLS.find((item) => item.id === `builtin:tool:${id}`)
	if (!found) throw new Error(id)
	const result = run(analyze(found.source), series(closes), {
		anchors: {
			entry: [START + 2 * HOUR, 100],
			target: [START + 30 * HOUR, levels[0]],
			stop: [START + 30 * HOUR, levels[1]],
			span: [end, 100],
		},
	})
	const draws = result.outputs.flatMap((output) => (output.kind === 'draw' ? [output] : []))
	const texts = draws.flatMap((output) => output.items.map((item) => item.text))
	const zone = draws.find((output) => output.title === 'Result zone')
	return { texts, zone, error: result.error }
}

const flat = Array.from({ length: 20 }, () => 100)

describe('position tools', () => {
	it('keeps a long open while neither level is reached', () => {
		const { texts, zone, error } = play('long', flat, [110, 95])
		expect(error).toBeUndefined()
		expect(zone?.items).toHaveLength(1)
		expect(texts.some((text) => text.startsWith('Open PnL: 0'))).toBe(true)
	})

	it('stops following the price once the zone ends', () => {
		const closes = [...flat.slice(0, 8), 102, 104, 111, 111]
		const found = play('long', closes, [110, 95], START + 9 * HOUR)
		const item = found.zone?.items[0]
		expect(found.texts.some((text) => text.startsWith('Closed'))).toBe(false)
		expect(item?.x2).toBe(START + 9 * HOUR)
		expect(item?.y2).toBe(104)
	})

	it('follows the price while the trade is open', () => {
		const { texts, zone } = play('long', [...flat.slice(0, 8), 102, 104], [110, 95])
		const item = zone?.items[0]
		expect(item?.y2).toBe(104)
		expect(item?.x2).toBe(START + 9 * HOUR)
		expect(texts.some((text) => text.startsWith('Open PnL: 8.00'))).toBe(true)
	})

	it('closes a long on its target with a positive result', () => {
		const { texts, zone } = play('long', [...flat.slice(0, 8), 105, 111, 111, 111], [110, 95])
		expect(zone?.items).toHaveLength(1)
		expect(texts.some((text) => text.startsWith('Closed PnL: 20.00'))).toBe(true)
	})

	it('closes a long on its stop with a negative result', () => {
		const { texts, zone } = play('long', [...flat.slice(0, 8), 97, 94, 94, 94], [110, 95])
		expect(zone?.items).toHaveLength(1)
		expect(texts.some((text) => text.startsWith('Closed PnL: -10.00'))).toBe(true)
	})

	it('closes a short on its target below the entry', () => {
		const { texts, zone } = play('short', [...flat.slice(0, 8), 96, 89, 89, 89], [90, 105])
		expect(zone?.items).toHaveLength(1)
		expect(texts.some((text) => text.startsWith('Closed PnL: 20.00'))).toBe(true)
	})

	it('ignores a level touched before the entry', () => {
		const { texts } = play('long', [111, 111, ...flat.slice(2)], [110, 95])
		expect(texts.some((text) => text.startsWith('Open PnL: 0'))).toBe(true)
	})
})
