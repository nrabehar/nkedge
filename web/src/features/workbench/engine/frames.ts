import { requiredFrames } from '@nkedge/script'
import type { Analysis, Candle, Value } from '@nkedge/script'

import type { Bar } from './bar'
import { presetInfos } from './resolutions'
import type { ResolutionCode } from './resolutions'

export type FrameSet = Readonly<Record<number, readonly Candle[]>>

export const NO_FRAMES: FrameSet = {}

export const frameCodes = (
	analysis: Analysis,
	values: Readonly<Record<string, Value>>,
	step: number,
): ResolutionCode[] =>
	requiredFrames(analysis, step, values).flatMap((frame) => {
		const match = presetInfos().find(
			(item) => item.seconds === frame.seconds && frame.months === 0 && item.available,
		)
		return match ? [match.code] : []
	})

export const frameSetOf = (
	loaded: Readonly<Partial<Record<ResolutionCode, readonly Bar[]>>>,
): FrameSet => {
	const set: Record<number, readonly Candle[]> = {}
	for (const item of presetInfos()) {
		const bars = loaded[item.code]
		if (bars && bars.length > 0) {
			set[item.seconds] = bars.map((bar) => ({ ...bar, time: bar.time * 1000 }))
		}
	}
	return set
}
