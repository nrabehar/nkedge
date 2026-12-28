const FRAMES = [
	['M1', 60_000],
	['M5', 300_000],
	['M15', 900_000],
	['H1', 3_600_000],
	['H4', 14_400_000],
	['D1', 86_400_000],
] as const

const WANTED = 90
const AROUND = 0.75
const LEAST_AROUND = 25

export type TradeWindow = { resolution: string; from: string; to: string }

export const tradeWindows = (
	entryAt: string,
	exitAt: string | null,
	now: number,
): TradeWindow[] => {
	const start = Date.parse(entryAt)
	const end = exitAt === null ? now : Date.parse(exitAt)
	const held = Math.max(0, end - start)
	const first = FRAMES.findIndex(([, size]) => held / size <= WANTED)
	return FRAMES.slice(first === -1 ? FRAMES.length - 1 : first).map(([resolution, size]) => {
		const around = Math.max(held * AROUND, LEAST_AROUND * size)
		return {
			resolution,
			from: new Date(start - around).toISOString(),
			to: new Date(Math.min(now, end + around)).toISOString(),
		}
	})
}
