import type { Bar } from './bar'

export const mergeBars = (current: readonly Bar[], incoming: readonly Bar[]): Bar[] => {
	if (incoming.length === 0) return [...current]
	const byTime = new Map<number, Bar>()
	for (const bar of current) byTime.set(bar.time, bar)
	for (const bar of incoming) byTime.set(bar.time, bar)
	return [...byTime.values()].toSorted((a, b) => a.time - b.time)
}
