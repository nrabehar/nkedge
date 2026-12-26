import type { IChartApi } from 'lightweight-charts'

import type { Bar } from '../../engine/bar'
import type { SavedView } from '../../state/viewport-store'
import { toLogicalRange, toSavedView } from '../view-range'
import type { LogicalRange } from '../view-range'

const VIEW_SAVE_MS = 300

const timesOf = (bars: readonly Bar[]): number[] => bars.map((bar) => bar.time)

export class ViewportMemory {
	private key: string | undefined
	private pending: SavedView | undefined
	private timer: number | undefined
	private listener: ((key: string, view: SavedView) => void) | undefined

	set(key: string | undefined, saved: SavedView | undefined): void {
		window.clearTimeout(this.timer)
		this.key = key
		this.pending = saved
	}

	onSave(listener: (key: string, view: SavedView) => void): void {
		this.listener = listener
	}

	restore(chart: IChartApi, bars: readonly Bar[]): boolean {
		const saved = this.pending
		this.pending = undefined
		if (!saved) return false
		const range = toLogicalRange(saved, timesOf(bars))
		if (!range) return false
		chart.timeScale().setVisibleLogicalRange(range)
		return true
	}

	capture(range: LogicalRange | null, bars: readonly Bar[]): void {
		const key = this.key
		if (!key || !range || this.pending || bars.length === 0) return
		const view = toSavedView(range, timesOf(bars))
		if (!view) return
		window.clearTimeout(this.timer)
		this.timer = window.setTimeout(() => this.listener?.(key, view), VIEW_SAVE_MS)
	}
}
