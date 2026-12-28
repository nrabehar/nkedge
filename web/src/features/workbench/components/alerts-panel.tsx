import { IconPlus } from '@tabler/icons-react'
import { Link } from '@tanstack/react-router'
import { useState } from 'react'

import { AlertRow, NotificationRow, useAlerts, useTodaysTriggers } from '#/notifications'
import type { ServerAlert } from '#/notifications'
import { useNow } from '$/use-now'
import { Button } from '@ui/button'
import { Segmented } from '@ui/segmented'

import { workbenchCopy } from '../copy'

import { PanelEmpty, SidePanel } from './side-panel'

const REFRESH = 30_000

type Scope = 'here' | 'everywhere'

type Props = {
	instrumentId: string | undefined
	symbol: string | undefined
	stuck: number
	onMoveStuck: () => void
	onForgetStuck: () => void
	onCreate: () => void
	onEdit: (alert: ServerAlert) => void
	onClose: () => void
}

export const AlertsPanel = ({
	instrumentId,
	symbol,
	stuck,
	onMoveStuck,
	onForgetStuck,
	onCreate,
	onEdit,
	onClose,
}: Props) => {
	const copy = workbenchCopy.alerts
	const [scope, setScope] = useState<Scope>('here')
	const now = useNow(REFRESH)
	const alerts = useAlerts()
	const here = scope === 'here'
	const today = useTodaysTriggers(here ? instrumentId : undefined)
	const shown = (alerts.data ?? []).filter(
		(alert) => !here || alert.instrumentId === instrumentId,
	)

	return (
		<SidePanel
			title={copy.title}
			onClose={onClose}
			actions={
				<Button variant="ghost" size="icon-xs" aria-label={copy.create} onClick={onCreate}>
					<IconPlus />
				</Button>
			}
		>
			<div className="border-b px-3 py-2">
				<Segmented
					label={copy.scope}
					value={scope}
					options={[
						{ value: 'here', label: copy.here },
						{ value: 'everywhere', label: copy.everywhere },
					]}
					onChange={setScope}
				/>
			</div>
			<div className="min-h-0 flex-1 overflow-y-auto">
				{stuck > 0 && (
					<div className="flex flex-col gap-2 border-b px-3 py-3">
						<p className="text-sm text-warning">{copy.stuck(stuck)}</p>
						<div className="flex gap-2">
							<Button size="sm" variant="outline" onClick={onMoveStuck}>
								{copy.moveAgain}
							</Button>
							<Button size="sm" variant="ghost" onClick={onForgetStuck}>
								{copy.forget}
							</Button>
						</div>
					</div>
				)}
				{alerts.isError && (
					<PanelEmpty
						action={
							<Button
								size="sm"
								variant="outline"
								onClick={() => void alerts.refetch()}
							>
								{copy.retry}
							</Button>
						}
					>
						{copy.error}
					</PanelEmpty>
				)}
				{alerts.isSuccess && shown.length === 0 && (
					<PanelEmpty
						action={
							<Button size="sm" onClick={onCreate}>
								<IconPlus aria-hidden="true" />
								{copy.create}
							</Button>
						}
					>
						{here && symbol ? copy.noneHere(symbol) : copy.none}
					</PanelEmpty>
				)}
				{shown.length > 0 && (
					<ul className="divide-y px-3">
						{shown.map((alert) => (
							<AlertRow
								key={alert.id}
								alert={alert}
								now={now}
								onEdit={() => onEdit(alert)}
							/>
						))}
					</ul>
				)}
				{today.items.length > 0 && (
					<section className="border-t">
						<h3 className="px-3 pt-3 pb-1 text-xs font-medium text-muted-foreground">
							{copy.today}
						</h3>
						<ul>
							{today.items.map((item) => (
								<NotificationRow
									key={item.id}
									item={item}
									compact
									onOpen={() => undefined}
								/>
							))}
						</ul>
					</section>
				)}
			</div>
			<footer className="border-t px-3 py-2">
				<Link
					to="/notifications"
					search={{ tab: 'settings' }}
					className="rounded-sm text-sm text-muted-foreground outline-none hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring"
				>
					{copy.reach}
				</Link>
			</footer>
		</SidePanel>
	)
}
