import {
	IconAlarm,
	IconBuildingBank,
	IconBroadcast,
	IconCode,
	IconHelpCircle,
	IconInfoCircle,
	IconLayersSubtract,
	IconListDetails,
	IconWallet,
	IconReportAnalytics,
	IconTableOptions,
} from '@tabler/icons-react'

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
	onHelp: () => void
}

export const SideRail = ({ panels, activeAlerts, onPanel, onHelp }: SideRailProps) => {
	const { toolbar, objectTree, dataWindow, symbolInfo, paper } = workbenchCopy
	const signals = useCan('use_signals')
	const fundamentals = useCan('use_fundamentals')
	return (
		<nav
			aria-label={toolbar.panels}
			className="flex w-11 shrink-0 flex-col items-center gap-1 border-l bg-chrome py-2"
		>
			<RailButton
				label={toolbar.watchlist}
				side="left"
				active={panels.watchlist}
				onClick={() => onPanel('watchlist')}
			>
				<IconListDetails />
			</RailButton>
			<RailButton
				label={toolbar.alerts}
				side="left"
				active={panels.alerts}
				badge={activeAlerts}
				onClick={() => onPanel('alerts')}
			>
				<IconAlarm />
			</RailButton>
			{signals && (
				<RailButton
					label={signalsCopy.panel.title}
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
					side="left"
					active={panels.fundamentals}
					onClick={() => onPanel('fundamentals')}
				>
					<IconBuildingBank />
				</RailButton>
			)}
			<RailButton
				label={objectTree.title}
				side="left"
				active={panels.objects}
				onClick={() => onPanel('objects')}
			>
				<IconLayersSubtract />
			</RailButton>
			<RailButton
				label={dataWindow.title}
				side="left"
				active={panels.data}
				onClick={() => onPanel('data')}
			>
				<IconTableOptions />
			</RailButton>
			<RailButton
				label={symbolInfo.title}
				side="left"
				active={panels.info}
				onClick={() => onPanel('info')}
			>
				<IconInfoCircle />
			</RailButton>
			<span className="mt-auto" />
			<RailButton
				label={toolbar.editor}
				side="left"
				active={panels.editor}
				onClick={() => onPanel('editor')}
			>
				<IconCode />
			</RailButton>
			<RailButton
				label={paper.toggle}
				side="left"
				active={panels.paper}
				onClick={() => onPanel('paper')}
			>
				<IconWallet />
			</RailButton>
			<RailButton
				label={toolbar.tester}
				side="left"
				active={panels.tester}
				onClick={() => onPanel('tester')}
			>
				<IconReportAnalytics />
			</RailButton>
			<RailButton label={toolbar.shortcuts} side="left" onClick={onHelp}>
				<IconHelpCircle />
			</RailButton>
		</nav>
	)
}
