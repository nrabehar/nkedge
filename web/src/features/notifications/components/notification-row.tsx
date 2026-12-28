import {
	IconAlertTriangle,
	IconBell,
	IconBolt,
	IconCalendarEvent,
	IconChartLine,
	IconListSearch,
	IconPlugConnectedX,
	IconScale,
	IconSettings,
} from '@tabler/icons-react'
import { useRouter } from '@tanstack/react-router'
import type { ReactNode } from 'react'

import { cn } from '$/cn'
import { formatDateTime } from '$/format-date'
import { useNow } from '$/use-now'

import type { Notification, NotificationType } from '../api/notifications-api'
import { notificationsCopy as copy } from '../copy'
import { localTimes } from '../engine/local-times'

const ICONS: Readonly<Record<NotificationType, typeof IconBell>> = {
	signal: IconBolt,
	price: IconBell,
	indicator: IconChartLine,
	release: IconCalendarEvent,
	bias: IconScale,
	scan: IconListSearch,
	data: IconPlugConnectedX,
	system: IconSettings,
}

const EVERY_MINUTE = 60_000

const timeOf = (at: string): string =>
	new Intl.DateTimeFormat('en', { hour: '2-digit', minute: '2-digit', hourCycle: 'h23' }).format(
		new Date(at),
	)

const Target = ({
	link,
	className,
	onOpen,
	children,
}: {
	link: string | null
	className: string
	onOpen: () => void
	children: ReactNode
}) => {
	const router = useRouter()
	if (!link)
		return (
			<button type="button" className={className} onClick={onOpen}>
				{children}
			</button>
		)
	return (
		<a
			href={link}
			className={className}
			onClick={(event) => {
				onOpen()
				if (event.metaKey || event.ctrlKey || event.shiftKey) return
				event.preventDefault()
				router.history.push(link)
			}}
		>
			{children}
		</a>
	)
}

export const NotificationRow = ({
	item,
	compact = false,
	actions,
	onOpen,
}: {
	item: Notification
	compact?: boolean
	actions?: ReactNode
	onOpen: () => void
}) => {
	const now = useNow(EVERY_MINUTE)
	const Icon = ICONS[item.type]
	const unread = item.readAt === null
	return (
		<li className="group/row relative flex items-start">
			<Target
				link={item.link}
				onOpen={onOpen}
				className={cn(
					'grid min-w-0 flex-1 cursor-pointer grid-cols-[auto_minmax(0,1fr)_auto] items-start gap-x-3 px-3 text-left outline-none transition-colors hover:bg-muted/50 focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-inset',
					compact ? 'py-2.5' : 'py-3',
				)}
			>
				<Icon
					aria-hidden="true"
					className={cn(
						'mt-0.5 size-4',
						unread ? 'text-foreground' : 'text-muted-foreground/70',
					)}
				/>
				<span className="flex min-w-0 flex-col gap-0.5">
					<span
						className={cn(
							'flex min-w-0 items-center gap-2 text-sm',
							unread ? 'font-medium' : 'text-muted-foreground',
						)}
					>
						<span className={cn(compact && 'truncate')}>{item.title}</span>
						{item.urgent && (
							<IconAlertTriangle
								aria-hidden
								className="size-3.5 shrink-0 text-warning"
							/>
						)}
						{item.urgent && <span className="sr-only">{copy.inbox.urgent}</span>}
					</span>
					{item.body && (
						<span
							className={cn(
								'text-sm break-words text-muted-foreground',
								compact && 'line-clamp-2 text-xs leading-relaxed',
							)}
						>
							{localTimes(item.body, new Date(now))}
						</span>
					)}
				</span>
				<span className="flex items-center gap-2 pt-0.5 font-data text-[11px] text-muted-foreground tabular-nums">
					<time dateTime={item.createdAt} title={formatDateTime(item.createdAt)}>
						{timeOf(item.createdAt)}
					</time>
					<span
						aria-hidden="true"
						className={cn('size-1.5 rounded-full', unread && 'bg-info')}
					/>
				</span>
			</Target>
			{actions}
		</li>
	)
}
