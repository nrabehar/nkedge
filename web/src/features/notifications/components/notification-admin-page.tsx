import { useState, type ReactNode } from 'react'

import { formatDateTime } from '$/format-date'
import { Button } from '@ui/button'
import { ConfirmButton } from '@ui/confirm-button'
import { PageHeader, PageLoading, PageNotice, PageSection } from '@ui/page-layout'

import { notificationAdminApi } from '../api/notification-admin-api'
import { notificationsCopy } from '../copy'
import { LIMITS } from '../engine/limits'
import { useNotificationSettings, useSenders } from '../hooks/use-notification-admin'
import { useNotificationsMutation } from '../hooks/use-notifications-mutation'

import { BotForm } from './bot-form'
import { LimitsForm } from './limits-form'
import { MailForm } from './mail-form'

const copy = notificationsCopy.admin

const SenderRow = ({
	name,
	detail,
	ready,
	removeTitle,
	onEdit,
	onRemove,
}: {
	name: string
	detail: ReactNode
	ready: boolean
	removeTitle: string
	onEdit: () => void
	onRemove: () => unknown
}) => (
	<li className="flex flex-wrap items-center justify-between gap-x-4 gap-y-2 py-3">
		<div className="flex min-w-0 flex-col gap-0.5">
			<p className="text-sm font-medium">{name}</p>
			<p className="text-sm break-words text-muted-foreground">{detail}</p>
		</div>
		<div className="flex items-center gap-1">
			<Button variant={ready ? 'ghost' : 'outline'} size="sm" onClick={onEdit}>
				{ready ? copy.change : copy.setUp}
			</Button>
			{ready && (
				<ConfirmButton
					compact
					label={`${copy.remove}: ${name}`}
					title={removeTitle}
					question={copy.removeQuestion}
					action={copy.remove}
					onConfirm={onRemove}
				/>
			)}
		</div>
	</li>
)

const Failed = ({ onRetry }: { onRetry: () => void }) => (
	<PageNotice
		action={
			<Button size="sm" variant="outline" onClick={onRetry}>
				{notificationsCopy.bell.retry}
			</Button>
		}
	>
		{copy.failed}
	</PageNotice>
)

export const NotificationAdminPage = () => {
	const senders = useSenders()
	const settings = useNotificationSettings()
	const [form, setForm] = useState<'mail' | 'bot' | 'limits'>()
	const remove = useNotificationsMutation(notificationAdminApi.removeSender, {
		refresh: ['notifications'],
		success: copy.removed,
	})
	const close = () => setForm(undefined)
	const email = senders.data?.email
	const telegram = senders.data?.telegram

	return (
		<div className="flex flex-col gap-8">
			<PageHeader title={copy.title} description={copy.description} />
			<PageSection title={copy.senders}>
				<p className="text-sm text-muted-foreground">{copy.always}</p>
				{senders.isPending && <PageLoading />}
				{senders.isError && <Failed onRetry={() => void senders.refetch()} />}
				{senders.data && (
					<ul className="divide-y border-y">
						<SenderRow
							name={copy.mail}
							ready={Boolean(email)}
							detail={
								email
									? `${email.host}:${String(email.port)}, ${email.from}. ${copy.tested(formatDateTime(email.testedAt))}`
									: copy.mailOff
							}
							removeTitle={copy.removeMailTitle}
							onEdit={() => setForm('mail')}
							onRemove={() => remove.mutateAsync('email')}
						/>
						<SenderRow
							name={copy.bot}
							ready={Boolean(telegram)}
							detail={
								telegram
									? `@${telegram.username}. ${copy.tested(formatDateTime(telegram.testedAt))}`
									: copy.botOff
							}
							removeTitle={copy.removeBotTitle}
							onEdit={() => setForm('bot')}
							onRemove={() => remove.mutateAsync('telegram')}
						/>
					</ul>
				)}
			</PageSection>
			<PageSection
				title={copy.limits}
				actions={
					<Button
						variant="outline"
						size="sm"
						disabled={!settings.data}
						onClick={() => setForm('limits')}
					>
						{copy.edit}
					</Button>
				}
			>
				{settings.isPending && <PageLoading />}
				{settings.isError && <Failed onRetry={() => void settings.refetch()} />}
				{settings.data && (
					<dl className="grid gap-x-10 border-y py-1 text-sm sm:grid-cols-2">
						{LIMITS.map(({ key }) => (
							<div
								key={key}
								className="flex items-baseline justify-between gap-4 py-1.5"
							>
								<dt className="text-muted-foreground">{copy.numbers[key].label}</dt>
								<dd className="whitespace-nowrap tabular-nums">
									{settings.data[key].toLocaleString('en-US')}{' '}
									{copy.numbers[key].unit}
								</dd>
							</div>
						))}
						<div className="flex items-baseline justify-between gap-4 py-1.5">
							<dt className="text-muted-foreground">{copy.hosts}</dt>
							<dd className="text-right font-data text-xs break-all">
								{settings.data.internalHosts.join(', ') || copy.hostsEmpty}
							</dd>
						</div>
					</dl>
				)}
			</PageSection>
			{form === 'mail' && senders.data && (
				<MailForm saved={senders.data.email} onClose={close} />
			)}
			{form === 'bot' && senders.data && (
				<BotForm saved={senders.data.telegram} onClose={close} />
			)}
			{form === 'limits' && settings.data && (
				<LimitsForm saved={settings.data} onClose={close} />
			)}
		</div>
	)
}
