import type { RenderModel } from '../engine/render-model'

export const FUTURE_MARGIN = 2

export const futureBars = (
	models: readonly RenderModel[],
	last: number | undefined,
	step: number,
): number => {
	if (last === undefined || step <= 0) return 0
	let furthest = last
	for (const model of models) {
		if (model.kind !== 'draw' || model.shape === 'cell') continue
		for (const item of model.items) furthest = Math.max(furthest, item.time1, item.time2)
	}
	return Math.ceil((furthest - last) / step)
}

export const rightSpace = (margin: number, future: number): number =>
	Math.max(margin, future > 0 ? future + FUTURE_MARGIN : 0)
