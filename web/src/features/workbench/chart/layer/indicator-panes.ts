import type { IChartApi } from 'lightweight-charts'

import type { TimeAxis } from '../../drawings/time-axis'
import type { DrawingStyle } from '../drawing-primitive'
import { IndicatorGroup, signatureOf } from '../indicator-group'
import type { IndicatorInput } from '../indicator-group'
import type { CrosshairSnapshot } from '../layer-types'
import type { MainSeries } from '../main-series'

export class IndicatorPanes {
	private readonly groups = new Map<string, IndicatorGroup>()

	private readonly chart: IChartApi
	private readonly style: () => DrawingStyle

	constructor(chart: IChartApi, style: () => DrawingStyle) {
		this.chart = chart
		this.style = style
	}

	sync(main: MainSeries, inputs: readonly IndicatorInput[], axis: TimeAxis): void {
		this.removeUnwanted(inputs)
		let pane = 1
		for (const input of inputs) {
			const group = this.upsert(main, input, pane, axis)
			if (!input.overlay) {
				group.moveToPane(pane)
				pane += 1
			}
		}
	}

	setAxis(axis: TimeAxis): void {
		for (const group of this.groups.values()) group.setAxis(axis)
	}

	mainPaneValues(time: number): number[] {
		return [...this.groups.values()]
			.filter((group) => group.paneIndex() === 0)
			.flatMap((group) => group.legend(time))
			.flatMap((entry) => (entry.value === undefined ? [] : [entry.value]))
	}

	snapshots(time: number | undefined): CrosshairSnapshot['indicators'] {
		return [...this.groups.values()].map((group) => ({
			instanceId: group.instanceId,
			pane: group.paneIndex(),
			entries: group.legend(time),
		}))
	}

	clear(): void {
		for (const group of this.groups.values()) group.dispose()
		this.groups.clear()
	}

	private removeUnwanted(inputs: readonly IndicatorInput[]): void {
		const wanted = new Set(inputs.map((input) => input.instanceId))
		for (const [id, group] of this.groups) {
			if (!wanted.has(id)) {
				group.dispose()
				this.groups.delete(id)
			}
		}
	}

	private upsert(
		main: MainSeries,
		input: IndicatorInput,
		pane: number,
		axis: TimeAxis,
	): IndicatorGroup {
		const existing = this.groups.get(input.instanceId)
		if (existing && existing.signature === signatureOf(input)) {
			existing.update(input.models)
			return existing
		}
		existing?.dispose()
		this.groups.delete(input.instanceId)
		const group = new IndicatorGroup(this.chart, main, input, pane, axis, this.style)
		this.groups.set(input.instanceId, group)
		return group
	}
}
