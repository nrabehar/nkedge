import { useMemo } from 'react'

import { TrendFrames } from '#/analysis'
import { toast } from '@ui/toast-manager'

import { CurrencyUnit } from '../components/currency-unit'
import { ChartView } from '../components/chart-view'
import { FavoritesBar } from '../components/favorites-bar'
import { ZOOM_TOOL } from '../components/drawing-toolbar'
import { ReplayBar } from '../components/replay-bar'
import { drawingKey } from '../engine/drawing-alert'
import { priceDigits } from '../engine/format'
import { formatSigned } from '../engine/format-stats'
import { equity, suggestedQuantity } from '../engine/paper'
import { infoOf } from '../engine/resolutions'
import type { TradeBook } from '../components/chart-view/trade-lines'
import { workbenchCopy } from '../copy'
import { useChartSettings } from '../state/chart-settings-store'
import { removeCompare } from '../state/compare-state'
import { toggleDrawingOption } from '../state/toggles'
import { workbenchStore } from '../state/workbench-store'
import { lockedIndicatorIds, removeIndicator, updateIndicator } from '../state/workbench-state'
import type { WorkbenchState } from '../state/workbench-state'

import { drawingOverlay } from './drawing-overlay'
import { useChartTools } from './use-chart-tools'
import type { AlertForm } from './use-alert-form'
import type { ChartData } from './use-chart-data'
import { canWatchDrawings } from './use-drawing-alerts'
import type { PaperActions } from './use-paper-actions'
import { useReplayStart } from './use-replay-start'
import type { JournalChart } from './use-journal-chart'
import type { DrawingSession } from './use-drawing-session'
import type { IndicatorSettings } from './use-indicator-settings'

const update = workbenchStore.update

type Props = {
	state: WorkbenchState
	data: ChartData
	session: DrawingSession
	alerts: AlertForm
	paper: PaperActions
	journal: JournalChart
	indicatorSettings: IndicatorSettings
	onChooseSymbol: () => void
	onConfigure: () => void
}

export const ChartPane = ({
	state,
	data,
	session,
	alerts,
	paper,
	journal,
	indicatorSettings,
	onChooseSymbol,
	onConfigure,
}: Props) => {
	const { replay, instrument, bars } = data
	const { indicators } = state
	const drawingAlert = canWatchDrawings(state, data)
		? (id: string) => alerts.setAlertForm({ editing: undefined, about: drawingKey(id) })
		: undefined
	const tools = useChartTools(state, data, session, onConfigure, drawingAlert, journal)
	const start = useReplayStart(data)
	const share = useChartSettings().trading.orderShare
	const replaying = replay.state.active
	const last = bars.at(-1)?.close
	const mine = <Item extends { instrumentId: string }>(items: readonly Item[]) =>
		items.filter((item) => item.instrumentId === state.instrumentId)
	const positions = mine(paper.account.positions)
	const orders = mine(paper.account.orders)
	const sameMoney = state.currency === undefined || state.currency === data.native
	const trades: TradeBook | undefined =
		last !== undefined && sameMoney && positions.length + orders.length > 0
			? {
					positions,
					orders,
					last: paper.prices.get(state.instrumentId ?? '') ?? last,
					onClose: paper.closePosition,
					onCancel: paper.cancelOrder,
					onMove: paper.move,
				}
			: undefined
	const quantity = suggestedQuantity(paper.account, paper.prices, last, share)
	const result = equity(paper.account, paper.prices) - paper.account.settings.initial
	const leaveReplay = () => {
		const count = paper.account.history.length + paper.account.positions.length
		if (paper.replaying && count > 0)
			toast.show(workbenchCopy.replay.summary(formatSigned(result), count))
		replay.stop()
	}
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
				overlay: drawingOverlay({
					state,
					session,
					onAlert: drawingAlert,
					onPractise:
						session.selection === undefined
							? undefined
							: tools.drawingPractice(session.selection),
					onJournal:
						session.selection === undefined
							? undefined
							: tools.drawingJournal(session.selection),
				}),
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
			spread={replaying ? undefined : data.spread}
			resolution={state.resolution}
			digits={priceDigits(bars.at(-1)?.close)}
			chartType={state.chartType}
			volume={state.volume}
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
						onExit={leaveReplay}
						waiting={start.waiting}
						onAnywhere={start.anywhere}
						onDate={start.fromDate}
						trade={
							paper.replaying
								? {
										result,
										holding: positions.length > 0,
										ready: quantity !== undefined && sameMoney,
										onTrade: (side) => {
											if (quantity === undefined) return
											paper.submit({
												side,
												qty: quantity,
												kind: 'market',
												price: undefined,
												stop: undefined,
												target: undefined,
											})
										},
										onCloseAll: () =>
											positions[0] && paper.closePosition(positions[0].id),
									}
								: undefined
						}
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
			onIndicatorAlert={
				replaying
					? undefined
					: (id) => {
							const about = alerts.choices.find(({ key }) =>
								key.startsWith(`${id}:`),
							)?.key
							alerts.setAlertForm(
								about ? { editing: undefined, about } : { editing: undefined },
							)
						}
			}
			syncCursor={state.sync.cursor}
			tools={tools}
			trades={trades}
			journal={journal.book}
			alerts={replaying || !sameMoney ? undefined : alerts.book}
			trend={
				replaying ? undefined : (
					<TrendFrames
						instrumentId={state.instrumentId}
						active={state.resolution}
						labelOf={(code) => infoOf(code)?.label ?? code}
						onPick={(resolution) => update((current) => ({ ...current, resolution }))}
					/>
				)
			}
			onRemove={(id) => update((current) => removeIndicator(current, id))}
			lockedIndicators={lockedIndicators}
		/>
	)
}
