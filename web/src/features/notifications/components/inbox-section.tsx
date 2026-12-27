import { IconMail, IconMailOpened, IconTrash } from '@tabler/icons-react'
import { Link } from '@tanstack/react-router'
import { useState } from 'react'

import { Button } from '@ui/button'
import { ConfirmButton } from '@ui/confirm-button'
import { PageLoading, PageNotice } from '@ui/page-layout'
import { Select } from '@ui/select'

import { NOTIFICATION_TYPES } from '../api/notifications-api'
import { notificationsCopy } from '../copy'
import { groupByDay } from '../engine/days'
import { useClearRead, useInbox, useMarkRead, useRemoveNotification } from '../hooks/use-inbox'

import { NotificationRow } from './notification-row'

const copy = notificationsCopy.inbox
const ALL = ''
const UNREAD = 'unread'

export const InboxSection = () => {
	const [filter, setFilter] = useState(ALL)
	const type = NOTIFICATION_TYPES.find((one) => one === filter)
	const inbox = useInbox(filter === UNREAD ? { unread: true } : type ? { type } : {})
	const mark = useMarkRead()
	const remove = useRemoveNotification()
	const clear = useClearRead()
	const items = (inbox.data?.pages ?? []).flatMap((page) => page.items)
	const unread = inbox.data?.pages[0]?.unread ?? 0
	const empty = inbox.data !== undefined && items.length === 0

	if (empty && filter === ALL)
		return (
			<PageNotice
				title={copy.empty}
				action={
					<Button asChild variant="outline" size="sm">
						<Link to="/notifications" search={{ tab: 'alerts' }}>
							{copy.emptyAction}
						</Link>
					</Button>
				}
			>
				{copy.emptyText}
			</PageNotice>
		)

	return (
		<div className="flex flex-col gap-4">
			<div className="flex flex-wrap items-center justify-between gap-2">
				<div className="w-52">
					<Select aria-label={copy.filter} value={filter} onValueChange={setFilter}>
						<option value={ALL}>{copy.all}</option>
						<option value={UNREAD}>{copy.unread}</option>
						{NOTIFICATION_TYPES.map((one) => (
							<option key={one} value={one}>
								{notificationsCopy.types[one].label}
							</option>
						))}
					</Select>
				</div>
				<div className="flex items-center gap-2">
					{unread > 0 && (
						<Button
							variant="outline"
							size="sm"
							onClick={() => mark.mutate({ ids: 'all', read: true })}
						>
							{copy.markAll}
						</Button>
					)}
					{items.some((item) => item.readAt !== null) && (
						<ConfirmButton
							label={copy.clearRead}
							title={copy.clearTitle}
							question={copy.clearQuestion}
							onConfirm={() => clear.mutateAsync(undefined)}
						/>
					)}
				</div>
			</div>
			{inbox.isPending && <PageLoading />}
			{inbox.isError && (
				<PageNotice
					action={
						<Button size="sm" variant="outline" onClick={() => void inbox.refetch()}>
							{notificationsCopy.bell.retry}
						</Button>
					}
				>
					{copy.failed}
				</PageNotice>
			)}
			{empty && (
				<PageNotice
					action={
						<Button size="sm" variant="outline" onClick={() => setFilter(ALL)}>
							{copy.showAll}
						</Button>
					}
				>
					{copy.nothing}
				</PageNotice>
			)}
			{groupByDay(items, new Date(inbox.dataUpdatedAt)).map(
				({ key, label, items: ofDay }) => (
					<section key={key} className="flex flex-col">
						<h2 className="pb-1.5 text-xs font-medium text-muted-foreground">
							{label}
						</h2>
						<ul className="divide-y border-y">
							{ofDay.map((item) => (
								<NotificationRow
									key={item.id}
									item={item}
									onOpen={() => {
										if (!item.readAt)
											mark.mutate({ ids: [item.id], read: true })
									}}
									actions={
										<span className="flex shrink-0 items-center self-center">
											<Button
												variant="ghost"
												size="icon-sm"
												aria-label={
													item.readAt ? copy.markUnread : copy.markRead
												}
												title={
													item.readAt ? copy.markUnread : copy.markRead
												}
												className="text-muted-foreground"
												onClick={() =>
													mark.mutate({
														ids: [item.id],
														read: item.readAt === null,
													})
												}
											>
												{item.readAt ? <IconMail /> : <IconMailOpened />}
											</Button>
											<Button
												variant="ghost"
												size="icon-sm"
												aria-label={copy.remove}
												title={copy.remove}
												disabled={
													remove.isPending && remove.variables === item.id
												}
												className="text-muted-foreground hover:text-destructive"
												onClick={() => remove.mutate(item.id)}
											>
												<IconTrash />
											</Button>
										</span>
									}
								/>
							))}
						</ul>
					</section>
				),
			)}
			{inbox.hasNextPage && (
				<Button
					variant="outline"
					size="sm"
					className="self-center"
					disabled={inbox.isFetchingNextPage}
					onClick={() => void inbox.fetchNextPage()}
				>
					{inbox.isFetchingNextPage ? copy.loadingMore : copy.more}
				</Button>
			)}
		</div>
	)
}
