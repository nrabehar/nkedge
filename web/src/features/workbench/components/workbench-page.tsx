import { useEffect } from 'react'

import { AddTrade, TradeDrawer } from '#/journal'
import { cn } from '$/cn'
import { TooltipProvider } from '@ui/tooltip'

import type { LayoutId } from '../state/workbench-state'
import { useWorkbench } from '../state/workbench-store'
import { useChartSettings } from '../state/chart-settings-store'
import { BottomPanels } from '../page/bottom-panels'
import { ChartPane } from '../page/chart-pane'
import { PageDialogs } from '../page/dialogs'
import { ExtraPane } from '../page/extra-pane'
import { LeftBar } from '../page/left-bar'
import { SidePanels } from '../page/side-panels'
import { TopBar } from '../page/top-bar'
import { useAlertForm } from '../page/use-alert-form'
import { useChartData } from '../page/use-chart-data'
import { useDialogs } from '../page/use-dialogs'
import { useDrawingAlerts } from '../page/use-drawing-alerts'
import { useJournalChart } from '../page/use-journal-chart'
import { useDrawingSession } from '../page/use-drawing-session'
import { useIndicatorSettings } from '../page/use-indicator-settings'
import { usePageShortcuts } from '../page/use-page-shortcuts'
import { liveBook, usePaperActions } from '../page/use-paper-actions'
import { usePaperFeed } from '../hooks/use-paper-feed'
import { useReplayBook } from '../page/use-replay-book'
import { useScriptActions } from '../page/use-script-actions'
import { syncLibraries } from '../engine/library-registry'
import { resolveLocale, setNumberLocale } from '../engine/format'

const GRID: Record<LayoutId, string> = {
	single: 'grid-cols-1',
	cols2: 'grid-cols-2',
	rows2: 'grid-cols-1 grid-rows-2',
	cols3: 'grid-cols-3',
	rows3: 'grid-cols-1 grid-rows-3',
	grid4: 'grid-cols-2 grid-rows-2',
	grid6: 'grid-cols-3 grid-rows-2',
	grid8: 'grid-cols-4 grid-rows-2',
}

export const WorkbenchPage = () => {
	const state = useWorkbench()
	syncLibraries(state.scripts)
	const data = useChartData(state)
	const session = useDrawingSession(state, data)
	const alerts = useAlertForm(state)
	useDrawingAlerts(state, data, session)
	const journal = useJournalChart(state, data, session)
	const dialogs = useDialogs()
	const scripts = useScriptActions(state)
	const prices = usePaperFeed(state.paper, state.instrumentId, state.price)
	const replayBook = useReplayBook(data, state.instrumentId, state.paper.settings)
	const paper = usePaperActions(
		data,
		state.instrumentId,
		replayBook ?? liveBook(state.paper, prices),
	)
	const indicatorSettings = useIndicatorSettings(data.reports)
	const shortcuts = usePageShortcuts(data, session, alerts, dialogs)
	const settings = useChartSettings()
	const vision = settings.canvas.colorVision
	const { scale, motion, locale, editorFont } = settings.interface

	useEffect(() => {
		const root = document.documentElement
		root.dataset.vision = vision
		root.dataset.motion = motion
		root.style.fontSize = `${scale}%`
		root.style.setProperty('--editor-font', `${String(editorFont)}px`)
		return () => {
			delete root.dataset.vision
			delete root.dataset.motion
			root.style.removeProperty('font-size')
			root.style.removeProperty('--editor-font')
		}
	}, [vision, motion, scale, editorFont])
	setNumberLocale(resolveLocale(locale, navigator.languages))

	return (
		<TooltipProvider>
			<div className="flex h-dvh flex-col overflow-hidden bg-background text-foreground">
				<TopBar state={state} data={data} dialogs={dialogs} alerts={alerts} />
				<div className="relative flex min-h-0 flex-1 max-md:flex-col max-md:[&>aside]:absolute max-md:[&>aside]:inset-x-0 max-md:[&>aside]:top-0 max-md:[&>aside]:bottom-14 max-md:[&>aside]:z-20 max-md:[&>aside]:h-auto max-md:[&>aside]:w-full max-md:[&>aside]:border-l-0 max-md:[&>aside]:bg-background">
					<LeftBar state={state} session={session} />
					<div className="flex min-w-0 flex-1 flex-col">
						<div className={cn('grid min-h-0 flex-1', GRID[state.layout])}>
							<div className="flex min-h-0 min-w-0 flex-col">
								<ChartPane
									state={state}
									data={data}
									session={session}
									alerts={alerts}
									paper={paper}
									journal={journal}
									indicatorSettings={indicatorSettings}
									onChooseSymbol={() => dialogs.setSearching(true)}
									onConfigure={() => dialogs.setConfiguring(true)}
								/>
							</div>
							{state.panes.map((_, index) => (
								<ExtraPane key={index} state={state} index={index} />
							))}
						</div>
						<BottomPanels
							state={state}
							data={data}
							session={session}
							scripts={scripts}
							indicatorSettings={indicatorSettings}
							paper={paper}
							onAddStrategy={() => dialogs.addFrom('strategy')}
						/>
					</div>
					<SidePanels
						state={state}
						data={data}
						session={session}
						alerts={alerts}
						dialogs={dialogs}
					/>
				</div>
				{journal.adding && (
					<AddTrade start={journal.adding} onClose={() => journal.setAdding(undefined)} />
				)}
				{journal.viewing !== undefined && (
					<TradeDrawer
						id={journal.viewing}
						onClose={() => journal.setViewing(undefined)}
					/>
				)}
				<PageDialogs
					state={state}
					data={data}
					session={session}
					alerts={alerts}
					dialogs={dialogs}
					scripts={scripts}
					indicatorSettings={indicatorSettings}
					shortcuts={shortcuts}
				/>
			</div>
		</TooltipProvider>
	)
}
