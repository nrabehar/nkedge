import type { Bar } from './bar'

export type ComparePoint = { time: number; value: number }

export type CompareLine = {
	id: string
	symbol: string
	color: string
	points: ComparePoint[]
}

export const rebase = (main: readonly Bar[], other: readonly Bar[]): ComparePoint[] => {
	const first = main[0]
	const last = main.at(-1)
	if (!first || !last) return []
	const otherByTime = new Map(other.map((bar) => [bar.time, bar.close]))
	const anchor = main.find((bar) => otherByTime.has(bar.time))
	const anchorOther = anchor ? otherByTime.get(anchor.time) : undefined
	if (!anchor || anchorOther === undefined || anchorOther === 0) return []
	const factor = anchor.close / anchorOther
	return other
		.filter((bar) => bar.time >= first.time && bar.time <= last.time)
		.map((bar) => ({ time: bar.time, value: bar.close * factor }))
}

export const compareLines = (
	main: readonly Bar[],
	items: readonly { id: string; symbol: string }[],
	loaded: ReadonlyMap<string, readonly Bar[]>,
	palette: readonly string[],
): CompareLine[] =>
	items.flatMap((item, index) => {
		const bars = loaded.get(item.id)
		if (!bars) return []
		const points = rebase(main, bars)
		return points.length === 0
			? []
			: [
					{
						id: item.id,
						symbol: item.symbol,
						color: palette[index % palette.length] ?? 'currentColor',
						points,
					},
				]
	})
