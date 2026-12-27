import { useState } from 'react'

import { formatDateTime } from '$/format-date'
import { Button } from '@ui/button'
import { PageLoading, PageSection } from '@ui/page-layout'
import { Status, type StatusLevel } from '@ui/status'

import type { Delivery } from '../api/notifications-api'
import { notificationsCopy } from '../copy'
import { useDeliveries } from '../hooks/use-inbox'

const copy = notificationsCopy.deliveries
const LEVEL: Readonly<Record<Delivery['status'], StatusLevel>> = {
	pending: 'busy',
	sending: 'busy',
	sent: 'success',
	failed: 'critical',
	skipped: 'off',
}

const detailOf = (delivery: Delivery): string | undefined => {
	if (delivery.status === 'pending' && delivery.held)
		return copy.held(formatDateTime(delivery.nextAt))
	const reason = delivery.reason ? notificationsCopy.reasons[delivery.reason] : undefined
	if (delivery.status === 'pending' && delivery.attempts > 0)
		return [reason, copy.retry(formatDateTime(delivery.nextAt), delivery.attempts)]
			.filter(Boolean)
			.join(' ')
	return reason
}

export const DeliveriesSection = () => {
	const [open, setOpen] = useState(false)
	const deliveries = useDeliveries(open)
	return (
		<PageSection
			title={copy.title}
			actions={
				!open && (
					<Button variant="outline" size="sm" onClick={() => setOpen(true)}>
						{copy.show}
					</Button>
				)
			}
		>
			{open && deliveries.isPending && <PageLoading />}
			{deliveries.isError && <p className="text-sm text-destructive">{copy.failedToLoad}</p>}
			{deliveries.data?.length === 0 && (
				<p className="text-sm text-muted-foreground">{copy.empty}</p>
			)}
			{deliveries.data && deliveries.data.length > 0 && (
				<ul className="divide-y border-y">
					{deliveries.data.map((delivery) => {
						const detail = detailOf(delivery)
						return (
							<li
								key={delivery.id}
								className="grid gap-x-4 gap-y-0.5 py-2 text-sm sm:grid-cols-[minmax(0,1fr)_minmax(0,1fr)_auto]"
							>
								<span className="min-w-0">
									<span className="block truncate">{delivery.title}</span>
									<span className="block truncate text-xs text-muted-foreground">
										{delivery.channel}
									</span>
								</span>
								<span className="min-w-0">
									<Status level={LEVEL[delivery.status]}>
										{copy.statuses[delivery.status]}
									</Status>
									{detail && (
										<span className="block text-xs text-muted-foreground">
											{detail}
										</span>
									)}
								</span>
								<time
									dateTime={delivery.createdAt}
									className="font-data text-xs text-muted-foreground tabular-nums"
								>
									{formatDateTime(delivery.sentAt ?? delivery.createdAt)}
								</time>
							</li>
						)
					})}
				</ul>
			)}
		</PageSection>
	)
}
