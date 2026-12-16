import type { Bar } from './bar'

const HEADER = 'time,open,high,low,close,volume'

export const barsToCsv = (bars: readonly Bar[]): string =>
	[
		HEADER,
		...bars.map((bar) =>
			[
				new Date(bar.time * 1000).toISOString(),
				bar.open,
				bar.high,
				bar.low,
				bar.close,
				bar.volume,
			].join(','),
		),
	].join('\n') + '\n'
