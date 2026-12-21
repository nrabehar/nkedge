import type {
	ISeriesApi,
	ISeriesPrimitive,
	ISeriesPrimitiveAxisView,
	SeriesAttachedParameter,
	SeriesType,
} from 'lightweight-charts'

export type CountdownState = { price: number; text: string; color: string; offset: number }

export class CountdownPrimitive implements ISeriesPrimitive {
	private series: ISeriesApi<SeriesType> | undefined
	private request: (() => void) | undefined
	private state: CountdownState | undefined
	private y: number | undefined

	private readonly view: ISeriesPrimitiveAxisView = {
		coordinate: () => this.y ?? 0,
		fixedCoordinate: () => this.y ?? 0,
		text: () => this.state?.text ?? '',
		textColor: () => '#ffffff',
		backColor: () => this.state?.color ?? '#787b86',
		visible: () => this.y !== undefined && this.state !== undefined,
		tickVisible: () => false,
	}

	attached(parameter: SeriesAttachedParameter): void {
		this.series = parameter.series
		this.request = parameter.requestUpdate
	}

	detached(): void {
		this.series = undefined
		this.request = undefined
	}

	set(state: CountdownState | undefined): void {
		this.state = state
		this.request?.()
	}

	updateAllViews(): void {
		const state = this.state
		const coordinate = state ? this.series?.priceToCoordinate(state.price) : null
		this.y =
			state && coordinate !== null && coordinate !== undefined
				? coordinate + state.offset
				: undefined
	}

	priceAxisViews(): readonly ISeriesPrimitiveAxisView[] {
		return [this.view]
	}
}
