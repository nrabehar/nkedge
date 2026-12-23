import type {
	IChartApiBase,
	IPrimitivePaneRenderer,
	IPrimitivePaneView,
	ISeriesApi,
	ISeriesPrimitive,
	Logical,
	SeriesAttachedParameter,
	SeriesType,
} from 'lightweight-charts'

export type LivePulseState = {
	index: number
	price: number
	color: string
	onBar: boolean
}

export const PULSE_MS = 1100
const DOT_RADIUS = 3
const HALO_RADIUS = 6
const RING_SPREAD = 13
const BESIDE_GAP = 0.5
const BESIDE_MIN = 7

export const besideOffset = (spacing: number): number =>
	Math.max(spacing * BESIDE_GAP + 3, BESIDE_MIN)

export const pulseProgress = (elapsed: number): number | undefined =>
	elapsed < 0 || elapsed >= PULSE_MS ? undefined : elapsed / PULSE_MS

const easeOut = (t: number): number => 1 - (1 - t) ** 3

const prefersReducedMotion = (): boolean =>
	typeof window !== 'undefined' && window.matchMedia('(prefers-reduced-motion: reduce)').matches

type Spot = { x: number; y: number; color: string; progress: number | undefined }

class PulseRenderer implements IPrimitivePaneRenderer {
	private readonly spot: Spot | undefined

	constructor(spot: Spot | undefined) {
		this.spot = spot
	}

	draw(target: Parameters<IPrimitivePaneRenderer['draw']>[0]): void {
		const spot = this.spot
		if (!spot) return
		target.useMediaCoordinateSpace(({ context }) => {
			const { x, y, color, progress } = spot
			context.save()
			context.fillStyle = color
			if (progress !== undefined) {
				const eased = easeOut(progress)
				context.beginPath()
				context.arc(x, y, DOT_RADIUS + RING_SPREAD * eased, 0, Math.PI * 2)
				context.globalAlpha = 0.32 * (1 - eased)
				context.fill()
			}
			context.beginPath()
			context.arc(x, y, HALO_RADIUS, 0, Math.PI * 2)
			context.globalAlpha = 0.2
			context.fill()
			context.beginPath()
			context.arc(x, y, DOT_RADIUS, 0, Math.PI * 2)
			context.globalAlpha = 1
			context.fill()
			context.restore()
		})
	}
}

export class LivePulsePrimitive implements ISeriesPrimitive {
	private chart: IChartApiBase | undefined
	private series: ISeriesApi<SeriesType> | undefined
	private request: (() => void) | undefined
	private state: LivePulseState | undefined
	private spot: Spot | undefined
	private startedAt: number | undefined
	private frame: number | undefined

	private readonly view: IPrimitivePaneView = {
		zOrder: () => 'top',
		renderer: () => new PulseRenderer(this.spot),
	}

	attached(parameter: SeriesAttachedParameter): void {
		this.chart = parameter.chart
		this.series = parameter.series
		this.request = parameter.requestUpdate
	}

	detached(): void {
		this.stop()
		this.chart = undefined
		this.series = undefined
		this.request = undefined
	}

	set(next: LivePulseState | undefined): void {
		const previous = this.state
		this.state = next
		const moved =
			next !== undefined &&
			previous !== undefined &&
			previous.index <= next.index &&
			previous.price !== next.price
		if (moved && this.startedAt === undefined && !prefersReducedMotion()) this.start()
		this.request?.()
	}

	private start(): void {
		this.startedAt = performance.now()
		const loop = () => {
			this.request?.()
			const started = this.startedAt
			if (started === undefined || performance.now() - started >= PULSE_MS) {
				this.stop()
				this.request?.()
				return
			}
			this.frame = requestAnimationFrame(loop)
		}
		this.frame = requestAnimationFrame(loop)
	}

	private stop(): void {
		if (this.frame !== undefined) cancelAnimationFrame(this.frame)
		this.frame = undefined
		this.startedAt = undefined
	}

	updateAllViews(): void {
		const state = this.state
		const chart = this.chart
		const series = this.series
		if (!state || !chart || !series) {
			this.spot = undefined
			return
		}
		const timeScale = chart.timeScale()
		const barX = timeScale.logicalToCoordinate(state.index as Logical)
		const y = series.priceToCoordinate(state.price)
		if (barX === null || y === null) {
			this.spot = undefined
			return
		}
		const spacing = timeScale.options().barSpacing
		const x = state.onBar ? barX : barX + besideOffset(spacing)
		if (x < 0 || x > timeScale.width()) {
			this.spot = undefined
			return
		}
		const started = this.startedAt
		this.spot = {
			x,
			y,
			color: state.color,
			progress:
				started === undefined ? undefined : pulseProgress(performance.now() - started),
		}
	}

	paneViews(): readonly IPrimitivePaneView[] {
		return [this.view]
	}
}
