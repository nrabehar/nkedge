import { CrosshairMode } from 'lightweight-charts'
import type { IChartApi } from 'lightweight-charts'

import type { ChartSettings } from '../../state/chart-settings'
import type { CursorEffects } from '../cursor-effects'
import { CURSOR_ATTRIBUTE, installCursorStyles } from '../cursor-styles'
import type { DrawingController } from '../drawing-controller'
import type { CursorMode } from '../layer-types'

const LINES: Readonly<Record<CursorMode, { vert: boolean; horz: boolean }>> = {
	cross: { vert: true, horz: true },
	horizontal: { vert: false, horz: true },
	vertical: { vert: true, horz: false },
	dot: { vert: true, horz: true },
	arrow: { vert: false, horz: false },
	demonstration: { vert: true, horz: true },
	magic: { vert: true, horz: true },
	eraser: { vert: true, horz: true },
}

const HIDDEN_CROSSHAIR: ReadonlySet<CursorMode> = new Set(['arrow'])

const crosshairFor = (mode: CursorMode, linesAllowed: boolean) => {
	const lines = LINES[mode]
	return {
		mode: HIDDEN_CROSSHAIR.has(mode) ? CrosshairMode.Hidden : CrosshairMode.Normal,
		vertLine: { visible: lines.vert && linesAllowed },
		horzLine: { visible: lines.horz && linesAllowed },
	}
}

const effectModeOf = (mode: CursorMode) =>
	mode === 'demonstration' || mode === 'magic' ? mode : undefined

export class CursorPainter {
	private mode: CursorMode = 'cross'

	private readonly chart: IChartApi
	private readonly controller: DrawingController
	private readonly effects: CursorEffects

	constructor(chart: IChartApi, controller: DrawingController, effects: CursorEffects) {
		this.chart = chart
		this.controller = controller
		this.effects = effects
	}

	setMode(mode: CursorMode, settings: ChartSettings): void {
		this.mode = mode
		this.apply(settings)
	}

	apply(settings: ChartSettings): void {
		const mode = this.mode
		this.controller.setEraser(mode === 'eraser')
		this.controller.setDemonstration(mode === 'demonstration')
		this.effects.setMode(effectModeOf(mode))
		this.chart.applyOptions({ crosshair: crosshairFor(mode, settings.canvas.cursorLines) })
		this.paint(settings)
	}

	paint(settings: ChartSettings): void {
		const { cursorInk, cursorHalo } = settings.canvas
		installCursorStyles({ ink: cursorInk, halo: cursorHalo })
		for (const pane of this.chart.panes()) {
			pane.getHTMLElement()?.setAttribute(CURSOR_ATTRIBUTE, this.mode)
		}
	}
}
