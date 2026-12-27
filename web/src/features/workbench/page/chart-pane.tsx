import { useMemo } from 'react'

import { CurrencyUnit } from '../components/currency-unit'
import { ChartView } from '../components/chart-view'
import { FavoritesBar } from '../components/favorites-bar'
import { ZOOM_TOOL } from '../components/drawing-toolbar'
import { ReplayBar } from '../components/replay-bar'
import { priceDigits } from '../engine/format'
import { removeCompare } from '../state/compare-state'
import { toggleDrawingOption } from '../state/toggles'
import { workbenchStore } from '../state/workbench-store'
import { lockedIndicatorIds, removeIndicator, updateIndicator } from '../state/workbench-state'
import type { WorkbenchState } from '../state/workbench-state'

import { drawingOverlay } from './drawing-overlay'
import { useChartTools } from './use-chart-tools'
import type { AlertForm } from './use-alert-form'
import type { ChartData } from './use-chart-data'
import type { DrawingSession } from './use-drawing-session'
import type { IndicatorSettings } from './use-indicator-settings'

const update = workbenchStore.update

type Props = {
	state: WorkbenchState
	data: ChartData
	session: DrawingSession
	alerts: AlertForm
	indicatorSettings: IndicatorSettings
	onChooseSymbol: () => void
	onConfigure: () => void
}

export const ChartPane = ({
	state,
	data,
	session,
	alerts,
	indicatorSettings,
	onChooseSymbol,
	onConfigure,
}: Props) => {
	const { replay, instrument, bars } = data
	const { indicators } = state
	const tools = useChartTools(state, data, session, onConfigure)
	const lockAll = state.drawingOptions.lockIndicators
	const lockedIndicators = useMemo(
		() => lockedIndicatorIds(indicators, lockAll),
		[indicators, lockAll],
	)
	return (
		<ChartView
			bars={bars}
			compare={data.compareLines}
			onAlertAt={(price) => alerts.setAlertForm({ editing: undefined, price })}
			onRemoveCompare={(id) => update((current) => removeCompare(current, id))}
			step={data.step}
			drawing={{
				objects: session.objects,
				tracked: session.tracked,
				tool: session.toolSpec,
				toolName: session.toolSpec?.name,
				magnet: state.drawingOptions.magnet ? state.drawingOptions.magnetMode : 'off',
				snapIndicators: state.drawingOptions.snapIndicators,
				stay: state.drawingOptions.stay,
				zoom: session.tool === ZOOM_TOOL,
				cursor: state.cursor,
				selected: session.selection,
				events: session.events,
				overlay: drawingOverlay({ state, session }),
			}}
			favorites={
				state.drawingOptions.favorites ? (
					<FavoritesBar
						favorites={state.favorites}
						activeTool={session.tool}
						onTool={session.pickTool}
						onClose={() =>
							update((current) => toggleDrawingOption(current, 'favorites'))
						}
					/>
				) : undefined
			}
			unit={
				<CurrencyUnit
					native={data.native}
					value={state.currency}
					pending={data.rate === undefined}
					onChange={(currency) => update((current) => ({ ...current, currency }))}
				/>
			}
			status={data.status}
			feed={data.feed}
			hasInstrument={state.instrumentId !== undefined}
			symbol={data.symbol}
			instrumentId={state.instrumentId}
			instrumentType={instrument.data?.type}
			description={instrument.data?.name}
			source={instrument.data?.source}
			spread={data.spread}
			resolution={state.resolution}
			digits={priceDigits(bars.at(-1)?.close)}
			chartType={state.chartType}
			volume={state.volume}
			markers={alerts.markers}
			scale={state.scale}
			scaleOptions={state.scaleOptions}
			onScale={(scale) => update((current) => ({ ...current, scale }))}
			onScaleOptions={(scaleOptions) => update((current) => ({ ...current, scaleOptions }))}
			focus={data.focus}
			follow={replay.state.active && !replay.selecting}
			onBarClick={(time) => {
				if (replay.selecting) replay.select(time)
			}}
			banner={
				replay.state.active ? (
					<ReplayBar
						state={replay.state}
						selecting={replay.selecting}
						onBack={() => replay.step(-1)}
						onForward={() => replay.step(1)}
						onToggle={replay.toggle}
						onSpeed={replay.speed}
						onExit={replay.stop}
					/>
				) : undefined
			}
			inputs={data.inputs}
			reports={data.reports}
			loadingOlder={data.loadingOlder}
			onNeedOlder={data.loadOlder}
			onRetry={data.reload}
			onChooseSymbol={onChooseSymbol}
			onToggle={(id) =>
				update((current) => {
					const target = current.indicators.find((item) => item.id === id)
					return target
						? updateIndicator(current, id, { visible: !target.visible })
						: current
				})
			}
			onSettings={indicatorSettings.setSettingsFor}
			syncCursor={state.sync.cursor}
			tools={tools}
			onRemove={(id) => update((current) => removeIndicator(current, id))}
			lockedIndicators={lockedIndicators}
		/>
	)
}
