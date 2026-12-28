import {
	IconAlarm,
	IconBuildingBank,
	IconBroadcast,
	IconCode,
	IconGauge,
	IconHelpCircle,
	IconInfoCircle,
	IconLayersSubtract,
	IconListDetails,
	IconWallet,
	IconReportAnalytics,
	IconTableOptions,
} from '@tabler/icons-react'

import { analysisCopy } from '#/analysis'
import { useCan } from '#/auth'
import { fundamentalsCopy } from '#/fundamentals'
import { signalsCopy } from '#/signals'

import { workbenchCopy } from '../copy'
import type { WorkbenchState } from '../state/workbench-state'

import { RailButton } from './rail-button'

type Panel = keyof WorkbenchState['panels']

type SideRailProps = {
	panels: WorkbenchState['panels']
	activeAlerts: number
	onPanel: (panel: Panel) => void
	helping: boolean
	onHelp: () => void
}

export const SideRail = ({ panels, activeAlerts, onPanel, helping, onHelp }: SideRailProps) => {
	const { toolbar, objectTree, dataWindow, symbolInfo, paper, rail, guide } = workbenchCopy
	const signals = useCan('use_signals')
	const fundamentals = useCan('use_fundamentals')
	return (
		<nav
			aria-label={toolbar.panels}
			className="no-scrollbar relative flex w-[4.5rem] shrink-0 flex-col items-center gap-0.5 overflow-y-auto border-l bg-chrome px-1 py-1.5 max-md:h-14 max-md:w-full max-md:flex-row max-md:overflow-x-auto max-md:overflow-y-hidden max-md:border-t max-md:border-l-0"
		>
			<RailButton
				label={toolbar.watchlist}
				text={rail.watchlist}
				side="left"
				active={panels.watchlist}
				onClick={() => onPanel('watchlist')}
			>
				<IconListDetails />
			</RailButton>
			<RailButton
				label={toolbar.alerts}
				text={rail.alerts}
				side="left"
				active={panels.alerts}
				badge={activeAlerts}
				onClick={() => onPanel('alerts')}
			>
				<IconAlarm />
			</RailButton>
			<RailButton
				label={analysisCopy.panelTitle}
				text={rail.analysis}
				side="left"
				active={panels.analysis}
				onClick={() => onPanel('analysis')}
			>
				<IconGauge />
			</RailButton>
			{signals && (
				<RailButton
					label={signalsCopy.panel.title}
					text={rail.signals}
					side="left"
					active={panels.signals}
					onClick={() => onPanel('signals')}
				>
					<IconBroadcast />
				</RailButton>
			)}
			{fundamentals && (
				<RailButton
					label={fundamentalsCopy.panel.title}
					text={rail.economy}
					side="left"
					active={panels.fundamentals}
					onClick={() => onPanel('fundamentals')}
				>
					<IconBuildingBank />
				</RailButton>
			)}
			<RailButton
				label={objectTree.title}
				text={rail.objects}
				side="left"
				active={panels.objects}
				onClick={() => onPanel('objects')}
			>
				<IconLayersSubtract />
			</RailButton>
			<RailButton
				label={dataWindow.title}
				text={rail.data}
				side="left"
				active={panels.data}
				onClick={() => onPanel('data')}
			>
				<IconTableOptions />
			</RailButton>
			<RailButton
				label={symbolInfo.title}
				text={rail.info}
				side="left"
				active={panels.info}
				onClick={() => onPanel('info')}
			>
				<IconInfoCircle />
			</RailButton>
			<span className="mt-auto max-md:hidden" />
			<RailButton
				label={toolbar.editor}
				text={rail.scripts}
				side="left"
				active={panels.editor}
				onClick={() => onPanel('editor')}
			>
				<IconCode />
			</RailButton>
			<RailButton
				label={paper.toggle}
				text={rail.practice}
				side="left"
				active={panels.paper}
				onClick={() => onPanel('paper')}
			>
				<IconWallet />
			</RailButton>
			<RailButton
				label={toolbar.tester}
				text={rail.tester}
				side="left"
				active={panels.tester}
				onClick={() => onPanel('tester')}
			>
				<IconReportAnalytics />
			</RailButton>
			<RailButton
				label={guide.title}
				text={rail.help}
				side="left"
				active={helping}
				onClick={onHelp}
			>
				<IconHelpCircle />
			</RailButton>
		</nav>
	)
}
