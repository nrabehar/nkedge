import { IconBell } from '@tabler/icons-react'
import { Link } from '@tanstack/react-router'
import { Popover } from 'radix-ui'
import { useState } from 'react'

import { Button } from '@ui/button'
import { PageLoading } from '@ui/page-layout'

import { notificationsCopy } from '../copy'
import { useInbox, useMarkRead, usePreferences } from '../hooks/use-inbox'
import { useNotificationStream } from '../hooks/use-notification-stream'

import { NotificationRow } from './notification-row'

const copy = notificationsCopy.bell
const SHOWN = 8
const MOST = 99

const footerLink =
	'rounded-sm text-sm text-muted-foreground outline-none hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring'

export const NotificationBell = () => {
	const [open, setOpen] = useState(false)
	const lost = useNotificationStream()
	usePreferences()
	const inbox = useInbox()
	const mark = useMarkRead()
	const unread = inbox.data?.pages[0]?.unread ?? 0
	const items = (inbox.data?.pages[0]?.items ?? []).slice(0, SHOWN)

	return (
		<Popover.Root open={open} onOpenChange={setOpen}>
			<Popover.Trigger asChild>
				<Button
					variant="ghost"
					size="icon"
					aria-label={copy.label(unread)}
					title={copy.label(unread)}
					className="relative"
				>
					<IconBell />
					{unread > 0 && (
						<span
							aria-hidden="true"
							className="absolute top-0 right-0 flex h-4 min-w-4 items-center justify-center rounded-full bg-foreground px-1 font-data text-[10px] leading-none font-medium text-background tabular-nums"
						>
							{unread > MOST ? `${String(MOST)}+` : unread}
						</span>
					)}
				</Button>
			</Popover.Trigger>
			<Popover.Portal>
				<Popover.Content
					align="end"
					sideOffset={6}
					collisionPadding={8}
					className="z-50 flex max-h-[min(34rem,var(--radix-popover-content-available-height))] w-[min(25rem,calc(100vw-1rem))] flex-col overflow-hidden rounded-lg bg-popover text-popover-foreground shadow-md ring-1 ring-foreground/10 duration-100 outline-none data-[state=open]:animate-in data-[state=open]:fade-in-0"
				>
					<header className="flex h-11 shrink-0 items-center justify-between gap-3 border-b px-3">
						<p className="text-sm font-semibold">{copy.title}</p>
						{unread > 0 && (
							<Button
								variant="ghost"
								size="xs"
								onClick={() => mark.mutate({ ids: 'all', read: true })}
							>
								{copy.markAll}
							</Button>
						)}
					</header>
					{lost && (
						<output className="block border-b px-3 py-2 text-xs text-warning">
							{copy.offline}
						</output>
					)}
					<div className="min-h-0 flex-1 overflow-y-auto">
						{inbox.isPending && (
							<div className="p-3">
								<PageLoading />
							</div>
						)}
						{inbox.isError && (
							<div className="flex flex-col items-start gap-2 px-3 py-5 text-sm">
								<p className="text-muted-foreground">{copy.failed}</p>
								<Button
									size="sm"
									variant="outline"
									onClick={() => void inbox.refetch()}
								>
									{copy.retry}
								</Button>
							</div>
						)}
						{inbox.data && items.length === 0 && (
							<p className="px-3 py-6 text-sm text-muted-foreground">{copy.empty}</p>
						)}
						<ul className="divide-y">
							{items.map((item) => (
								<NotificationRow
									key={item.id}
									compact
									item={item}
									onOpen={() => {
										if (!item.readAt)
											mark.mutate({ ids: [item.id], read: true })
										if (item.link) setOpen(false)
									}}
								/>
							))}
						</ul>
					</div>
					<footer className="flex shrink-0 items-center justify-between border-t px-3 py-2.5">
						<Link
							to="/notifications"
							search={{ tab: 'inbox' }}
							className={footerLink}
							onClick={() => setOpen(false)}
						>
							{copy.all}
						</Link>
						<Link
							to="/notifications"
							search={{ tab: 'alerts' }}
							className={footerLink}
							onClick={() => setOpen(false)}
						>
							{copy.alerts}
						</Link>
					</footer>
				</Popover.Content>
			</Popover.Portal>
		</Popover.Root>
	)
}
