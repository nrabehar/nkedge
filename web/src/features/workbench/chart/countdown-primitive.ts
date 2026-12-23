import type {
	ISeriesApi,
	ISeriesPrimitive,
	ISeriesPrimitiveAxisView,
	SeriesAttachedParameter,
	SeriesType,
} from 'lightweight-charts'

export type CountdownState = { price: number; text: string; color: string; offset: number }

const DARK_TEXT = '#000000'
const LIGHT_TEXT = '#ffffff'
const LUMINANCE_SPLIT = 160

export const contrastText = (color: string | undefined): string => {
	const hex = color === undefined ? undefined : /^#([0-9a-f]{6})/i.exec(color)?.[1]
	if (!hex) return LIGHT_TEXT
	const channel = (offset: number) => Number.parseInt(hex.slice(offset, offset + 2), 16)
	const luminance = 0.199 * channel(0) + 0.687 * channel(2) + 0.114 * channel(4)
	return luminance > LUMINANCE_SPLIT ? DARK_TEXT : LIGHT_TEXT
}

export class CountdownPrimitive implements ISeriesPrimitive {
	private series: ISeriesApi<SeriesType> | undefined
	private request: (() => void) | undefined
	private state: CountdownState | undefined
	private y: number | undefined

	private readonly view: ISeriesPrimitiveAxisView = {
		coordinate: () => this.y ?? 0,
		fixedCoordinate: () => this.y ?? 0,
		text: () => this.state?.text ?? '',
		textColor: () => contrastText(this.state?.color),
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

const FIGURE_SPACE = '\u2007'
let context: CanvasRenderingContext2D | null | undefined

export const padToWidth = (text: string, reference: string, font: string): string => {
	context ??= document.createElement('canvas').getContext('2d')
	if (!context) return text
	context.font = font
	const space = context.measureText(FIGURE_SPACE).width
	if (!(space > 0)) return text
	const missing = Math.round(
		(context.measureText(reference).width - context.measureText(text).width) / space,
	)
	if (missing <= 0) return text
	const left = Math.floor(missing / 2)
	return `${FIGURE_SPACE.repeat(left)}${text}${FIGURE_SPACE.repeat(missing - left)}`
}
