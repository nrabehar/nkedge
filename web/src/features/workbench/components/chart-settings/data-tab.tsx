import { workbenchCopy } from '../../copy'
import { useChartLimits } from '../../hooks/use-chart-limits'
import { MAX_POLL_SECONDS, MAX_SAVED, MAX_UNDO_STEPS } from '../../state/chart-settings'
import { chartSettingsStore, useChartSettings } from '../../state/chart-settings-store'
import { Amount, Section } from '../settings-fields'

export const DataTab = () => {
	const copy = workbenchCopy.chartSettings
	const { data } = useChartSettings()
	const limits = useChartLimits()
	const { patch } = chartSettingsStore
	const candles = limits?.candles.max ?? Number.MAX_SAFE_INTEGER
	const instruments = limits?.instruments.max ?? Number.MAX_SAFE_INTEGER
	return (
		<>
			<Section title={copy.data.loading}>
				<Amount
					label={copy.data.pageSize}
					value={data.pageSize}
					min={50}
					max={candles}
					suffix={copy.data.bars}
					onChange={(pageSize) => patch('data', { pageSize })}
				/>
				<Amount
					label={copy.data.extraBars}
					value={data.extraBars}
					min={50}
					max={candles}
					suffix={copy.data.bars}
					onChange={(extraBars) => patch('data', { extraBars })}
				/>
				<Amount
					label={copy.data.searchResults}
					value={data.searchResults}
					min={5}
					max={instruments}
					onChange={(searchResults) => patch('data', { searchResults })}
				/>
				{limits && (
					<p className="text-xs text-muted-foreground">
						{copy.data.serverMax(limits.candles.max)}
					</p>
				)}
			</Section>
			<Section title={copy.data.refreshing}>
				<Amount
					label={copy.data.reconcile}
					value={data.reconcile}
					min={5}
					max={MAX_POLL_SECONDS}
					suffix={copy.data.seconds}
					onChange={(reconcile) => patch('data', { reconcile })}
				/>
				<Amount
					label={copy.data.refresh}
					value={data.refresh}
					min={2}
					max={MAX_POLL_SECONDS}
					suffix={copy.data.seconds}
					onChange={(refresh) => patch('data', { refresh })}
				/>
			</Section>
			<Section title={copy.data.keeping}>
				<Amount
					label={copy.data.undoSteps}
					value={data.undoSteps}
					min={10}
					max={MAX_UNDO_STEPS}
					onChange={(undoSteps) => patch('data', { undoSteps })}
				/>
				<Amount
					label={copy.data.savedLayouts}
					value={data.savedLayouts}
					min={1}
					max={MAX_SAVED}
					onChange={(savedLayouts) => patch('data', { savedLayouts })}
				/>
				<Amount
					label={copy.data.savedTemplates}
					value={data.savedTemplates}
					min={1}
					max={MAX_SAVED}
					onChange={(savedTemplates) => patch('data', { savedTemplates })}
				/>
			</Section>
		</>
	)
}
