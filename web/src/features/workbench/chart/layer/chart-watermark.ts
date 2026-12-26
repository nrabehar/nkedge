import { createTextWatermark } from 'lightweight-charts'
import type { IChartApi, ITextWatermarkPluginApi, Time } from 'lightweight-charts'

import type { ChartColors } from '@/shared/charts'

import { rgbaToHex } from '../../engine/colors'
import type { ChartSettings } from '../../state/chart-settings'
import { alphaHex } from '../main-series'

export class ChartWatermark {
	private text: string | undefined
	private plugin: ITextWatermarkPluginApi<Time> | undefined

	private readonly chart: IChartApi

	constructor(chart: IChartApi) {
		this.chart = chart
	}

	setText(text: string | undefined): void {
		this.text = text
	}

	apply(hasMain: boolean, settings: ChartSettings, colors: ChartColors | undefined): void {
		const { watermark, watermarkOpacity, watermarkSize, levelColor } = settings.canvas
		const text = watermark === 'hidden' ? undefined : this.text
		if (!text || !hasMain) {
			this.plugin?.detach()
			this.plugin = undefined
			return
		}
		const color = `${colors?.text ?? rgbaToHex(levelColor)}${alphaHex(watermarkOpacity)}`
		const lines = [{ text, color, fontSize: watermarkSize }]
		if (this.plugin) {
			this.plugin.applyOptions({ lines })
			return
		}
		const pane = this.chart.panes()[0]
		if (!pane) return
		this.plugin = createTextWatermark(pane, { horzAlign: 'center', vertAlign: 'center', lines })
	}
}
