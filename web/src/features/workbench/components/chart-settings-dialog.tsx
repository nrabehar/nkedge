import { useState } from 'react'

import { cn } from '$/cn'
import { Button } from '@ui/button'
import { Dialog, DialogContent, DialogDescription, DialogTitle } from '@ui/dialog'

import { workbenchCopy } from '../copy'
import type { SettingsGroup } from '../state/chart-settings'
import { chartSettingsStore } from '../state/chart-settings-store'

import { AlertsTab } from './chart-settings/alerts-tab'
import { CanvasTab } from './chart-settings/canvas-tab'
import { DataTab } from './chart-settings/data-tab'
import { InterfaceTab } from './chart-settings/interface-tab'
import { ScalesTab } from './chart-settings/scales-tab'
import { StatusLineTab } from './chart-settings/status-line-tab'
import { SymbolTab } from './chart-settings/symbol-tab'
import { TradingTab } from './chart-settings/trading-tab'

const TABS = [
	'symbol',
	'statusLine',
	'scales',
	'canvas',
	'trading',
	'alerts',
	'data',
	'interface',
] as const satisfies readonly SettingsGroup[]
type Tab = (typeof TABS)[number]

const PANELS: Readonly<Record<Tab, () => React.ReactNode>> = {
	symbol: SymbolTab,
	statusLine: StatusLineTab,
	scales: ScalesTab,
	canvas: CanvasTab,
	trading: TradingTab,
	alerts: AlertsTab,
	data: DataTab,
	interface: InterfaceTab,
}

type Props = { open: boolean; onOpenChange: (open: boolean) => void }

export const ChartSettingsDialog = ({ open, onOpenChange }: Props) => {
	const copy = workbenchCopy.chartSettings
	const [tab, setTab] = useState<Tab>('symbol')
	const Panel = PANELS[tab]

	return (
		<Dialog open={open} onOpenChange={onOpenChange}>
			<DialogContent
				closeLabel={copy.close}
				className="h-[min(36rem,calc(100dvh-2rem))] w-[min(44rem,calc(100vw-2rem))]"
			>
				<DialogTitle>{copy.title}</DialogTitle>
				<DialogDescription className="sr-only">{copy.description}</DialogDescription>
				<div className="flex min-h-0 flex-1 gap-4">
					<nav aria-label={copy.title} className="flex w-40 shrink-0 flex-col gap-0.5">
						{TABS.map((name) => (
							<button
								key={name}
								type="button"
								aria-current={tab === name ? 'page' : undefined}
								onClick={() => setTab(name)}
								className={cn(
									'relative cursor-pointer rounded-md px-2.5 py-1.5 text-left text-sm text-muted-foreground outline-none hover:bg-muted hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring',
									tab === name &&
										'bg-accent font-medium text-accent-foreground before:absolute before:inset-y-2 before:left-0 before:w-0.5 before:rounded-full before:bg-ring',
								)}
							>
								{copy.tabs[name]}
							</button>
						))}
					</nav>
					<div className="flex min-w-0 flex-1 flex-col gap-5 overflow-y-auto pr-1">
						<Panel />
					</div>
				</div>
				<div className="flex justify-end gap-2 border-t pt-3">
					{tab !== 'trading' && (
						<Button
							variant="outline"
							size="sm"
							onClick={() => chartSettingsStore.reset(tab)}
						>
							{copy.reset}
						</Button>
					)}
					<Button variant="outline" size="sm" onClick={chartSettingsStore.resetAll}>
						{copy.resetAll}
					</Button>
				</div>
			</DialogContent>
		</Dialog>
	)
}
