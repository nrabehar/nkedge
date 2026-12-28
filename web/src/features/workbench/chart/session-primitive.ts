import type {
	IChartApiBase,
	IPrimitivePaneRenderer,
	ISeriesPrimitive,
	Logical,
	SeriesAttachedParameter,
} from 'lightweight-charts'

import type { SessionBand, SessionId } from '../engine/sessions'

export type SessionLook = {
	colors: Readonly<Record<SessionId, string>>
	names: Readonly<Record<SessionId, string>>
	font: string
	ink: string
}

type Target = Parameters<IPrimitivePaneRenderer['draw']>[0]

const ROW: Readonly<Record<SessionId, number>> = { tokyo: 0, london: 1, newYork: 2 }
const STRIP = 3
const ROW_HEIGHT = 14
const LABEL_PAD = 6
const LIFT = 26

export class SessionPrimitive implements ISeriesPrimitive {
	private chart: IChartApiBase | undefined
	private refresh: (() => void) | undefined
	private bands: readonly SessionBand[] = []
	private look: SessionLook | undefined

	attached(parameter: SeriesAttachedParameter): void {
		this.chart = parameter.chart
		this.refresh = parameter.requestUpdate
	}

	detached(): void {
		this.chart = undefined
		this.refresh = undefined
	}

	set(bands: readonly SessionBand[], look: SessionLook | undefined): void {
		if (bands.length === 0 && this.bands.length === 0) return
		this.bands = bands
		this.look = look
		this.refresh?.()
	}

	updateAllViews(): void {}

	paneViews() {
		return [
			{
				zOrder: () => 'bottom' as const,
				renderer: (): IPrimitivePaneRenderer => ({ draw: (target) => this.paint(target) }),
			},
		]
	}

	private paint(target: Target): void {
		const { chart, look } = this
		const range = chart?.timeScale().getVisibleLogicalRange()
		if (!chart || !look || !range) return
		const scale = chart.timeScale()
		const half = scale.options().barSpacing / 2
		target.useMediaCoordinateSpace(({ context, mediaSize }) => {
			context.save()
			context.font = look.font
			context.textBaseline = 'bottom'
			for (const band of this.bands) {
				if (band.to < range.from || band.from > range.to) continue
				const from = scale.logicalToCoordinate(band.from as Logical)
				const to = scale.logicalToCoordinate(band.to as Logical)
				if (from === null || to === null) continue
				const left = from - half
				const width = to - from + half * 2
				const bottom = mediaSize.height - LIFT - ROW[band.id] * ROW_HEIGHT
				context.fillStyle = look.colors[band.id]
				context.fillRect(left, 0, width, mediaSize.height)
				context.globalAlpha = 1
				context.fillRect(left, bottom, width, STRIP)
				const name = look.names[band.id]
				if (context.measureText(name).width + LABEL_PAD * 2 > width) continue
				context.fillStyle = look.ink
				context.fillText(name, Math.max(left, 0) + LABEL_PAD, bottom)
			}
			context.restore()
		})
	}
}
