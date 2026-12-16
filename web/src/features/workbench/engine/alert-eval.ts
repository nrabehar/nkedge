import type { Bar } from './bar'
import type { AlertTrigger, Cursor, PriceCondition, PriceDirection } from '../state/alert-schema'

export type ScriptEvent = { bar: number; text: string }

export type Fire = {
	barTime: number
	text: string | undefined
	direction: 'up' | 'down' | undefined
}

export type Evaluation = {
	fires: Fire[]
	cursor: Cursor
	disable: boolean
}

const MAX_FIRES = 20

export const initialCursor = (bars: readonly Bar[], trigger: AlertTrigger): Cursor => {
	const last = bars.at(-1)
	if (!last) return { seen: undefined, reference: undefined, firedBar: undefined }
	const previous = bars.length > 1 ? bars.at(-2) : undefined
	return {
		seen: previous?.time ?? last.time - 1,
		reference: trigger === 'perBarClose' ? (previous?.close ?? last.close) : last.close,
		firedBar: undefined,
	}
}

const crossing = (
	reference: number,
	high: number,
	low: number,
	level: number,
	direction: PriceDirection,
): 'up' | 'down' | undefined => {
	if (direction !== 'down' && reference < level && high >= level) return 'up'
	if (direction !== 'up' && reference > level && low <= level) return 'down'
	return undefined
}

const finish = (fires: Fire[], cursor: Cursor, trigger: AlertTrigger): Evaluation => {
	if (trigger === 'once' && fires.length > 0) {
		return { fires: fires.slice(0, 1), cursor, disable: true }
	}
	return { fires: fires.slice(-MAX_FIRES), cursor, disable: false }
}

const closedPrice = (
	condition: PriceCondition,
	trigger: AlertTrigger,
	cursor: Cursor,
	bars: readonly Bar[],
): Evaluation => {
	const fires: Fire[] = []
	let reference = cursor.reference
	let seen = cursor.seen
	for (const bar of bars.slice(0, -1)) {
		if (seen !== undefined && bar.time <= seen) continue
		if (reference !== undefined) {
			const direction = crossing(
				reference,
				bar.close,
				bar.close,
				condition.level,
				condition.direction,
			)
			if (direction) fires.push({ barTime: bar.time, text: undefined, direction })
		}
		reference = bar.close
		seen = bar.time
		if (trigger === 'once' && fires.length > 0) break
	}
	return finish(fires, { seen, reference, firedBar: cursor.firedBar }, trigger)
}

const livePrice = (
	condition: PriceCondition,
	trigger: AlertTrigger,
	cursor: Cursor,
	bars: readonly Bar[],
	last: Bar,
): Evaluation => {
	const fresh = bars.filter((bar) => cursor.seen === undefined || bar.time > cursor.seen)
	const high = Math.max(last.close, ...fresh.map((bar) => bar.high))
	const low = Math.min(last.close, ...fresh.map((bar) => bar.low))
	const reference = cursor.reference ?? last.close
	const direction = crossing(reference, high, low, condition.level, condition.direction)
	const blocked = trigger === 'perBar' && cursor.firedBar === last.time
	const fired = direction !== undefined && !blocked
	const fires: Fire[] = fired ? [{ barTime: last.time, text: undefined, direction }] : []
	return finish(
		fires,
		{ seen: last.time, reference: last.close, firedBar: fired ? last.time : cursor.firedBar },
		trigger,
	)
}

export const evaluatePrice = (
	condition: PriceCondition,
	trigger: AlertTrigger,
	cursor: Cursor,
	bars: readonly Bar[],
): Evaluation => {
	const last = bars.at(-1)
	if (!last) return { fires: [], cursor, disable: false }
	return trigger === 'perBarClose'
		? closedPrice(condition, trigger, cursor, bars)
		: livePrice(condition, trigger, cursor, bars, last)
}

export const evaluateEvents = (
	events: readonly ScriptEvent[],
	trigger: AlertTrigger,
	cursor: Cursor,
	bars: readonly Bar[],
): Evaluation => {
	const limit = trigger === 'perBarClose' ? bars.length - 1 : bars.length
	const seen = cursor.seen ?? Number.NEGATIVE_INFINITY
	const known = new Set<string>()
	const fires: Fire[] = []
	for (const event of events.toSorted((a, b) => a.bar - b.bar)) {
		const bar = bars[event.bar]
		if (!bar || event.bar >= limit || bar.time <= seen) continue
		const key = `${String(event.bar)}|${event.text}`
		if (known.has(key)) continue
		known.add(key)
		fires.push({ barTime: bar.time, text: event.text, direction: undefined })
	}
	const closed = bars.length > 1 ? bars.at(-2)?.time : undefined
	const lastFire = fires.at(-1)?.barTime
	const advanced = Math.max(
		seen,
		closed ?? Number.NEGATIVE_INFINITY,
		lastFire ?? Number.NEGATIVE_INFINITY,
	)
	const next: Cursor = {
		seen: Number.isFinite(advanced) ? advanced : cursor.seen,
		reference: cursor.reference,
		firedBar: cursor.firedBar,
	}
	return finish(fires, next, trigger)
}
