import { SHAPE_PREFIX } from '@nkedge/script'
import type { FeedRow } from '@nkedge/script'

import type { Bar } from './bar'
import { heikinAshi } from './heikin-ashi'
import { reshape } from './synthetic-bars'

import type { FeedSet } from './feed-store'

const rowsOf = (bars: readonly Bar[]): FeedRow[] =>
	bars.map((bar) => ({
		time: bar.time * 1000,
		values: {
			open: bar.open,
			high: bar.high,
			low: bar.low,
			close: bar.close,
			volume: bar.volume,
		},
	}))

export const isShapeKey = (key: string): boolean => key.startsWith(SHAPE_PREFIX)

const shapeOf = (key: string, bars: readonly Bar[], step: number): readonly Bar[] => {
	const shape = key.slice(SHAPE_PREFIX.length)
	return shape === 'heikin' ? heikinAshi(bars) : reshape(bars, shape, step)
}

export const missingShapes = (
	wanted: readonly string[] | undefined,
	feeds: FeedSet,
	bars: readonly Bar[],
	step: number,
): FeedSet | undefined => {
	const keys = (wanted ?? []).filter((key) => isShapeKey(key) && !(key in feeds))
	if (keys.length === 0) return undefined
	return Object.fromEntries(keys.map((key) => [key, rowsOf(shapeOf(key, bars, step))]))
}
