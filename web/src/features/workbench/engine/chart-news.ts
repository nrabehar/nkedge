export type NewsEvent = {
	id: string
	title: string
	subject: string
	importance: number
	scheduledAt: string
	unit: string | null
	actual: number | null
	forecast: number | null
	previous: number | null
}

export type NewsMark = { time: number; importance: number; events: NewsEvent[] }

const WORDS: Readonly<Record<string, string>> = {
	'm/m': 'mom',
	'q/q': 'qoq',
	'y/y': 'yoy',
}

const sameName = (title: string): string =>
	title
		.toLowerCase()
		.split(/\s+/)
		.map((word) => WORDS[word] ?? word)
		.join(' ')

const known = (event: NewsEvent): number =>
	[event.actual, event.forecast, event.previous].filter((value) => value !== null).length

export const uniqueNews = (events: readonly NewsEvent[]): NewsEvent[] => {
	const kept = new Map<string, NewsEvent>()
	for (const event of events) {
		const key = `${event.scheduledAt}|${event.subject}|${sameName(event.title)}`
		const other = kept.get(key)
		if (!other || known(event) > known(other)) kept.set(key, event)
	}
	return [...kept.values()]
}

const byWeight = (a: NewsEvent, b: NewsEvent): number =>
	b.importance - a.importance || a.title.localeCompare(b.title)

export const newsBetween = (events: readonly NewsEvent[], from: number, to: number): NewsEvent[] =>
	events
		.filter((event) => {
			const at = Date.parse(event.scheduledAt) / 1000
			return at >= from && at < to
		})
		.toSorted(byWeight)

export const newsMarks = (events: readonly NewsEvent[], step: number): NewsMark[] => {
	const groups = new Map<number, NewsEvent[]>()
	for (const event of events) {
		const at = Date.parse(event.scheduledAt) / 1000
		const time = Math.floor(at / step) * step
		groups.set(time, [...(groups.get(time) ?? []), event])
	}
	return [...groups.entries()]
		.toSorted(([a], [b]) => a - b)
		.map(([time, items]) => ({
			time,
			importance: Math.max(...items.map((item) => item.importance)),
			events: items.toSorted(byWeight),
		}))
}

export type PlacedMark = { x: number; marks: NewsMark[] }

export const placeMarks = (
	marks: readonly NewsMark[],
	toX: (time: number) => number | undefined,
	width: number,
	gap: number,
): PlacedMark[] => {
	const placed: PlacedMark[] = []
	for (const mark of marks) {
		const x = toX(mark.time)
		if (x === undefined || x < 0 || x > width) continue
		const last = placed.at(-1)
		if (last && x - last.x < gap) last.marks.push(mark)
		else placed.push({ x, marks: [mark] })
	}
	return placed
}

const LATE = 3600

export type NewsVerdict =
	'higher' | 'lower' | 'expected' | 'up' | 'down' | 'same' | 'waiting' | 'missing'

export const newsVerdict = (event: NewsEvent, now: number): NewsVerdict => {
	const { actual, forecast, previous } = event
	if (actual === null)
		return now - Date.parse(event.scheduledAt) / 1000 > LATE ? 'missing' : 'waiting'
	if (forecast !== null)
		return actual > forecast ? 'higher' : actual < forecast ? 'lower' : 'expected'
	if (previous === null || actual === previous) return 'same'
	return actual > previous ? 'up' : 'down'
}

export const newsKnownAt = (events: readonly NewsEvent[], seconds: number): NewsEvent[] =>
	events.map((event) =>
		Date.parse(event.scheduledAt) / 1000 < seconds ? event : { ...event, actual: null },
	)
