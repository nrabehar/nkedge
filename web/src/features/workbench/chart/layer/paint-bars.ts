import type { IndicatorInput } from '../indicator-group'

export const paintsOf = (inputs: readonly IndicatorInput[]): Map<number, string> => {
	const paints = new Map<number, string>()
	for (const input of inputs) {
		for (const model of input.models) {
			if (model.kind === 'paintbar')
				for (const [time, color] of model.colors) paints.set(time, color)
		}
	}
	return paints
}

export const withoutPaints = (inputs: readonly IndicatorInput[]): IndicatorInput[] =>
	inputs.map((input) => ({
		...input,
		models: input.models.filter((model) => model.kind !== 'paintbar'),
	}))
