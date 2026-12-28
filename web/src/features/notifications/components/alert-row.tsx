import { IconChartCandle } from '@tabler/icons-react'
import { Link } from '@tanstack/react-router'

import { formatDateTime } from '$/format-date'
import { Button } from '@ui/button'
import { ConfirmButton } from '@ui/confirm-button'
import { Status, type StatusLevel } from '@ui/status'
import { Switch } from '@ui/switch'

import { formatRelative } from '#/auth'

import type { ServerAlert, StopReason } from '../api/alerts-api'
import { notificationsCopy } from '../copy'
import { alertSentence, usesBars } from '../engine/words'
import { useRemoveAlert, useUpdateAlert } from '../hooks/use-alerts'

const copy = notificationsCopy.alerts
const LEVEL: Readonly<Record<StopReason, StatusLevel>> = {
	paused: 'off',
	done: 'success',
	expired: 'off',
	too_often: 'warning',
	script_error: 'critical',
	list_removed: 'warning',
	no_access: 'warning',
}

export const AlertRow = ({
	alert,
	now,
	onEdit,
}: {
	alert: ServerAlert
	now: number
	onEdit: () => void
}) => {
	const update = useUpdateAlert()
	const remove = useRemoveAlert()
	const sentence = alertSentence(alert)
	const details = [
		notificationsCopy.form.triggers[alert.trigger].label,
		alert.resolution && usesBars(alert.condition.kind, alert.trigger)
			? copy.interval(alert.resolution)
			: undefined,
		alert.lastFiredAt
			? copy.lastRang(formatRelative(new Date(alert.lastFiredAt), now), alert.firedCount)
			: copy.neverRang,
		alert.expiresAt && alert.enabled ? copy.ends(formatDateTime(alert.expiresAt)) : undefined,
		alert.urgent ? notificationsCopy.form.urgent : undefined,
	].filter((part) => part !== undefined)

	return (
		<li className="flex flex-wrap items-center gap-x-4 gap-y-2 py-3">
			<div className="flex min-w-0 flex-1 basis-60 flex-col gap-0.5">
				<p className="text-sm font-medium break-words">{alert.name}</p>
				{sentence !== alert.name && (
					<p className="text-sm break-words text-muted-foreground">{sentence}</p>
				)}
				<p className="flex flex-wrap items-center gap-x-3 gap-y-0.5 text-xs text-muted-foreground">
					{!alert.enabled && alert.stopReason && (
						<Status level={LEVEL[alert.stopReason]}>
							{copy.stopReasons[alert.stopReason]}
						</Status>
					)}
					<span className="tabular-nums">{details.join(' · ')}</span>
				</p>
			</div>
			<div className="flex items-center gap-1">
				{alert.instrumentId && (
					<Button
						asChild
						variant="ghost"
						size="icon-sm"
						className="text-muted-foreground"
					>
						<Link
							to="/chart"
							search={{
								market: alert.instrumentId,
								...(alert.resolution ? { interval: alert.resolution } : {}),
							}}
							aria-label={copy.openChart(alert.symbol ?? '')}
							title={copy.openChart(alert.symbol ?? '')}
						>
							<IconChartCandle />
						</Link>
					</Button>
				)}
				<Button variant="ghost" size="sm" onClick={onEdit}>
					{copy.edit}
				</Button>
				<ConfirmButton
					compact
					label={`${copy.remove}: ${alert.name}`}
					title={copy.removeTitle(alert.name)}
					question={copy.removeQuestion}
					action={copy.remove}
					onConfirm={() => remove.mutateAsync(alert.id)}
				/>
				<Switch
					checked={alert.enabled}
					label={`${copy.on}: ${alert.name}`}
					disabled={update.isPending}
					onChange={(enabled) => update.mutate({ id: alert.id, patch: { enabled } })}
				/>
			</div>
		</li>
	)
}
