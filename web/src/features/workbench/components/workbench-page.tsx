import { TooltipProvider } from '@ui/tooltip'

import { useWorkbench } from '../state/workbench-store'
import { BottomPanels } from '../page/bottom-panels'
import { ChartPane } from '../page/chart-pane'
import { PageDialogs } from '../page/dialogs'
import { LeftBar } from '../page/left-bar'
import { SidePanels } from '../page/side-panels'
import { TopBar } from '../page/top-bar'
import { useAlertForm } from '../page/use-alert-form'
import { useChartData } from '../page/use-chart-data'
import { useDialogs } from '../page/use-dialogs'
import { useDrawingSession } from '../page/use-drawing-session'
import { useIndicatorSettings } from '../page/use-indicator-settings'
import { usePageShortcuts } from '../page/use-page-shortcuts'
import { useScriptActions } from '../page/use-script-actions'

export const WorkbenchPage = () => {
	const state = useWorkbench()
	const data = useChartData(state)
	const session = useDrawingSession(state, data)
	const alerts = useAlertForm(state, data.symbol)
	const dialogs = useDialogs()
	const scripts = useScriptActions(state)
	const indicatorSettings = useIndicatorSettings(data.reports)
	usePageShortcuts(data, session, alerts, dialogs)

	return (
		<TooltipProvider>
			<div className="flex h-dvh flex-col overflow-hidden bg-background text-foreground">
				<TopBar state={state} data={data} dialogs={dialogs} alerts={alerts} />
				<div className="flex min-h-0 flex-1">
					<LeftBar state={state} session={session} />
					<div className="flex min-w-0 flex-1 flex-col">
						<ChartPane
							state={state}
							data={data}
							session={session}
							alerts={alerts}
							indicatorSettings={indicatorSettings}
						/>
						<BottomPanels
							state={state}
							data={data}
							session={session}
							scripts={scripts}
							indicatorSettings={indicatorSettings}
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
				<PageDialogs
					state={state}
					data={data}
					session={session}
					alerts={alerts}
					dialogs={dialogs}
					scripts={scripts}
					indicatorSettings={indicatorSettings}
				/>
			</div>
		</TooltipProvider>
	)
}
