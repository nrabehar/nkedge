import {
	IconBrandDiscord,
	IconBrandTelegram,
	IconDeviceMobile,
	IconMail,
	IconPlus,
	IconWebhook,
} from '@tabler/icons-react'
import { useState } from 'react'

import { formatRelative } from '#/auth'

import { useNow } from '$/use-now'
import { Button } from '@ui/button'
import { ConfirmButton } from '@ui/confirm-button'
import { PageLoading, PageNotice, PageSection } from '@ui/page-layout'
import { Status } from '@ui/status'
import { Switch } from '@ui/switch'

import type { Channel } from '../api/channels-api'
import type { ChannelKind } from '../api/notifications-api'
import { notificationsCopy } from '../copy'
import {
	useChannelOptions,
	useChannels,
	useRemoveChannel,
	useTestChannel,
	useUpdateChannel,
} from '../hooks/use-channels'
import { notificationsError } from '../hooks/use-notifications-mutation'

import { ChannelForm } from './channel-form'
import { SigningKeyDialog } from './signing-key-dialog'

const copy = notificationsCopy.channels
const ICONS: Readonly<Record<ChannelKind, typeof IconMail>> = {
	push: IconDeviceMobile,
	telegram: IconBrandTelegram,
	email: IconMail,
	discord: IconBrandDiscord,
	webhook: IconWebhook,
}

const ChannelState = ({ channel, now }: { channel: Channel; now: number }) => {
	if (channel.lastError)
		return (
			<Status level="critical">
				{notificationsCopy.reasons[channel.lastError] ?? notificationsCopy.genericError}
			</Status>
		)
	if (!channel.enabled) return <Status level="off">{copy.off}</Status>
	return (
		<span>
			{channel.lastOkAt
				? copy.lastOk(formatRelative(new Date(channel.lastOkAt), now))
				: copy.neverOk}
		</span>
	)
}

const ChannelRow = ({
	channel,
	now,
	onShowKey,
}: {
	channel: Channel
	now: number
	onShowKey: () => void
}) => {
	const Icon = ICONS[channel.kind]
	const test = useTestChannel()
	const update = useUpdateChannel()
	const remove = useRemoveChannel()
	return (
		<li className="flex flex-wrap items-center gap-x-4 gap-y-2 py-3">
			<Icon aria-hidden="true" className="size-4.5 shrink-0 text-muted-foreground" />
			<div className="flex min-w-0 flex-1 basis-48 flex-col gap-0.5">
				<p className="text-sm font-medium break-words">
					{channel.name}
					{channel.destination !== '' && (
						<span className="ml-2 font-data text-xs font-normal text-muted-foreground">
							{channel.destination}
						</span>
					)}
				</p>
				<div className="text-xs text-muted-foreground">
					<ChannelState channel={channel} now={now} />
				</div>
				<p aria-live="polite" className="text-xs empty:hidden">
					{test.isSuccess && copy.tested}
					{test.isError && (
						<span className="text-destructive">
							{copy.testFailed(notificationsError(test.error))}
						</span>
					)}
				</p>
			</div>
			<div className="flex items-center gap-1">
				{channel.kind === 'webhook' && (
					<Button variant="ghost" size="sm" onClick={onShowKey}>
						{copy.secret}
					</Button>
				)}
				<Button
					variant="ghost"
					size="sm"
					disabled={test.isPending}
					onClick={() => test.mutate(channel.id)}
				>
					{test.isPending ? copy.testing : copy.test}
				</Button>
				<ConfirmButton
					compact
					label={`${copy.remove}: ${channel.name}`}
					title={copy.removeTitle(channel.name)}
					question={copy.removeQuestion}
					action={copy.remove}
					onConfirm={() => remove.mutateAsync(channel.id)}
				/>
				<Switch
					checked={channel.enabled}
					label={`${copy.working}: ${channel.name}`}
					disabled={update.isPending}
					onChange={(enabled) => update.mutate({ id: channel.id, enabled })}
				/>
			</div>
		</li>
	)
}

export const ChannelsSection = () => {
	const now = useNow(30_000)
	const channels = useChannels()
	const options = useChannelOptions()
	const [adding, setAdding] = useState(false)
	const [keyOf, setKeyOf] = useState<string>()
	const list = channels.data ?? []
	const full = options.data !== undefined && list.length >= options.data.maxChannels
	return (
		<PageSection
			title={copy.title}
			actions={
				<Button size="sm" disabled={!options.data || full} onClick={() => setAdding(true)}>
					<IconPlus />
					{copy.add}
				</Button>
			}
		>
			<p className="text-sm text-muted-foreground">{full ? copy.full : copy.intro}</p>
			{channels.isPending && <PageLoading />}
			{(channels.isError || options.isError) && (
				<PageNotice
					action={
						<Button
							size="sm"
							variant="outline"
							onClick={() => {
								void channels.refetch()
								void options.refetch()
							}}
						>
							{notificationsCopy.bell.retry}
						</Button>
					}
				>
					{copy.failed}
				</PageNotice>
			)}
			{list.length > 0 && (
				<ul className="divide-y border-y">
					{list.map((channel) => (
						<ChannelRow
							key={channel.id}
							channel={channel}
							now={now}
							onShowKey={() => setKeyOf(channel.id)}
						/>
					))}
				</ul>
			)}
			{adding && options.data && (
				<ChannelForm
					options={options.data}
					onDone={(created) => {
						setAdding(false)
						if (created?.signingSecret) setKeyOf(created.id)
					}}
				/>
			)}
			{keyOf && <SigningKeyDialog id={keyOf} onClose={() => setKeyOf(undefined)} />}
		</PageSection>
	)
}
