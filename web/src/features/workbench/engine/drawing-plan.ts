import type { Side } from '../state/paper-schema'

type Anchors = Readonly<Record<string, readonly [number, number]>>

export type DrawingPlan = { side: Side; entry: number; stop: number; target: number }

export const drawingPlan = (
	anchors: Anchors | undefined,
	digits: number,
): DrawingPlan | undefined => {
	const { entry, stop, target } = anchors ?? {}
	if (!entry || !stop || !target) return undefined
	const priceOf = ([, price]: readonly [number, number]) => Number(price.toFixed(digits))
	return {
		side: target[1] >= entry[1] ? 'buy' : 'sell',
		entry: priceOf(entry),
		stop: priceOf(stop),
		target: priceOf(target),
	}
}

export const orderKindAt = (side: Side, entry: number, last: number): 'limit' | 'stop' =>
	(side === 'buy') === entry <= last ? 'limit' : 'stop'
