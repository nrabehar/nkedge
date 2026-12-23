import { useState } from 'react'

import { cn } from '$/cn'

import type { AuditEvent } from '../api/schemas'
import { words } from '../engine/describe-grant'
import { formatMoment, formatRelative } from '../engine/moment'
import { describeAgent } from '../engine/session-labels'

const detailValue = (value: unknown): string => {
	if (typeof value === 'string') return value
	if (Array.isArray(value)) return value.map(detailValue).join(', ')
	return JSON.stringify(value)
}

const detailText = (details: Record<string, unknown>): string =>
	Object.entries(details)
		.filter(([, value]) => value !== null && value !== undefined && value !== '')
		.map(([key, value]) => `${words(key)}: ${detailValue(value)}`)
		.join(' · ')

export const AuditList = ({
	events,
	showActor = false,
}: {
	events: AuditEvent[]
	showActor?: boolean
}) => {
	const [now] = useState(() => Date.now())
	return (
		<ol className="flex flex-col divide-y rounded-lg border text-sm">
			{events.map((event) => {
				const details = detailText(event.details)
				return (
					<li
						key={event.id}
						className="grid gap-1 px-4 py-2.5 sm:grid-cols-[9rem_minmax(0,1fr)] sm:gap-4"
					>
						<time
							dateTime={event.at.toISOString()}
							title={formatMoment(event.at)}
							className="text-xs whitespace-nowrap text-muted-foreground sm:pt-0.5"
						>
							{formatRelative(event.at, now)}
						</time>
						<div className="flex min-w-0 flex-col gap-0.5">
							<span className="flex flex-wrap items-center gap-2">
								<span className="font-medium">
									{words(event.action.replace('.', ' · '))}
								</span>
								{event.outcome !== 'success' && (
									<span
										className={cn(
											'rounded-md px-1.5 py-0.5 text-[0.7rem] font-medium',
											event.outcome === 'denied'
												? 'bg-destructive/10 text-destructive'
												: 'bg-warning/10 text-warning',
										)}
									>
										{event.outcome}
									</span>
								)}
							</span>
							<span className="flex flex-wrap gap-x-3 gap-y-0.5 text-xs text-muted-foreground">
								{showActor && (
									<span>
										{event.actorLabel ??
											(event.actorId
												? `${words(event.actorType)} ${event.actorId}`
												: words(event.actorType))}
									</span>
								)}
								{event.targetType && (
									<span>
										{words(event.targetType)}{' '}
										{event.targetLabel ?? event.targetId}
									</span>
								)}
								{event.ip && <span>{event.ip}</span>}
								{describeAgent(event.userAgent) && (
									<span>{describeAgent(event.userAgent)}</span>
								)}
								{details && <span className="break-all">{details}</span>}
							</span>
						</div>
					</li>
				)
			})}
		</ol>
	)
}
