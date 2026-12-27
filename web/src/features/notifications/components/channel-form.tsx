import { Link } from '@tanstack/react-router'
import { useState } from 'react'

import { describeAgent } from '$/describe-agent'
import { Button } from '@ui/button'
import { ChoiceCards } from '@ui/choice-cards'
import { Field } from '@ui/field'
import { FormDialog } from '@ui/form-dialog'
import { Input } from '@ui/input'
import { Status } from '@ui/status'

import { useCan } from '#/auth'

import {
	channelsApi,
	type ChannelInput,
	type ChannelOptions,
	type ChannelTest,
	type CreatedChannel,
} from '../api/channels-api'
import { CHANNEL_KINDS, type ChannelKind } from '../api/notifications-api'
import { notificationsCopy } from '../copy'
import {
	addressError,
	EMPTY_CHANNEL,
	inputOf,
	isCode,
	type ChannelDraft,
} from '../engine/channel-draft'
import { connectDevice, pushProblem } from '../engine/push-device'
import { notificationKeys } from '../hooks/notification-keys'
import { useCreateChannel } from '../hooks/use-channels'
import { notificationsError, useNotificationsMutation } from '../hooks/use-notifications-mutation'

import { TelegramConnect } from './telegram-connect'

const copy = notificationsCopy.channelForm
const kinds = notificationsCopy.channels.kinds

const nameFor = (kind: ChannelKind): string =>
	kind === 'push' ? (describeAgent(navigator.userAgent) ?? kinds.push.label) : kinds[kind].label

const sentText = (draft: ChannelDraft): string => {
	if (draft.kind === 'email') return copy.email.sent(draft.address.trim())
	return draft.kind ? copy[draft.kind].sent : ''
}

class PushRefused extends Error {}

const NeedsSetup = ({ text, action }: { text: string; action: string }) => {
	const canSetUp = useCan('manage_integrations')
	return (
		<p className="text-sm text-muted-foreground">
			{text}{' '}
			{canSetUp && (
				<Link
					to="/admin/notifications"
					className="rounded-sm text-foreground underline underline-offset-2"
				>
					{action}
				</Link>
			)}
		</p>
	)
}

type Tested = { input: ChannelInput; reply: ChannelTest }

export const ChannelForm = ({
	options,
	onDone,
}: {
	options: ChannelOptions
	onDone: (created: CreatedChannel | null) => void
}) => {
	const [draft, setDraft] = useState<ChannelDraft>(EMPTY_CHANNEL)
	const [touched, setTouched] = useState(false)
	const [code, setCode] = useState('')
	const [tested, setTested] = useState<Tested>()
	const [blocked, setBlocked] = useState<string>()
	const create = useCreateChannel()
	const change = (patch: Partial<ChannelDraft>) => {
		setDraft((current) => ({ ...current, ...patch }))
		setTested(undefined)
		setBlocked(undefined)
	}
	const probe = useNotificationsMutation(
		async (value: ChannelDraft): Promise<Tested> => {
			let input = inputOf(value)
			if (value.kind === 'push') {
				const device = await connectDevice(options.pushKey)
				if (typeof device === 'string') throw new PushRefused(copy.push[device])
				input = { kind: 'push', ...device }
			}
			if (!input) throw new Error('incomplete')
			return { input, reply: await channelsApi.test(input) }
		},
		{ refresh: [...notificationKeys.channels, 'none'], quiet: true },
	)
	const problem = draft.kind === 'push' ? pushProblem() : undefined
	const missing =
		(draft.kind === 'telegram' && !options.telegramBot) ||
		(draft.kind === 'email' && !options.email) ||
		problem !== undefined
	const canTest = draft.kind === 'push' || inputOf(draft) !== undefined
	const needsCode = tested?.reply.needsCode ?? false
	const ready = tested !== undefined && (!needsCode || isCode(code)) && draft.name.trim() !== ''
	const invalid = addressError(draft)
	const fieldError = touched && invalid ? copy.fieldErrors[invalid] : undefined

	const runTest = () =>
		probe.mutate(draft, {
			onSuccess: setTested,
			onError: (error) =>
				setBlocked(
					error instanceof PushRefused
						? error.message
						: error instanceof DOMException
							? copy.push.failed
							: notificationsError(error),
				),
		})

	return (
		<FormDialog
			title={copy.title}
			description={copy.intro}
			submitLabel={copy.submit}
			pendingLabel={copy.saving}
			pending={create.isPending}
			disabled={!ready}
			disabledReason={
				!draft.kind
					? copy.pick
					: missing
						? undefined
						: needsCode && !isCode(code)
							? copy.typeCode
							: canTest
								? copy.testFirst
								: copy.fill
			}
			error={create.isError ? notificationsError(create.error) : undefined}
			extraAction={
				draft.kind &&
				!missing && (
					<Button
						type="button"
						size="sm"
						variant="outline"
						disabled={!canTest || probe.isPending || create.isPending}
						onClick={runTest}
					>
						{probe.isPending
							? notificationsCopy.channels.testing
							: notificationsCopy.channels.test}
					</Button>
				)
			}
			onClose={() => onDone(null)}
			onSubmit={() => {
				if (!tested) return
				create.mutate(
					{
						name: draft.name.trim(),
						input: tested.input,
						proof: tested.reply.proof,
						code: needsCode ? code.trim() : undefined,
					},
					{ onSuccess: onDone },
				)
			}}
		>
			<ChoiceCards<ChannelKind>
				label={copy.kind}
				value={draft.kind}
				options={CHANNEL_KINDS.map((kind) => ({ value: kind, ...kinds[kind] }))}
				onChange={(kind) => {
					change({ ...EMPTY_CHANNEL, kind, name: nameFor(kind) })
					setTouched(false)
					setCode('')
				}}
			/>
			{draft.kind === 'push' && (
				<p className="text-sm text-muted-foreground">
					{problem ? copy.push[problem] : copy.push.text}
				</p>
			)}
			{draft.kind === 'telegram' &&
				(options.telegramBot ? (
					<TelegramConnect
						bot={options.telegramBot}
						onFound={(telegramCode) => change({ telegramCode })}
					/>
				) : (
					<NeedsSetup text={copy.telegram.missing} action={copy.telegram.setup} />
				))}
			{draft.kind === 'email' &&
				(options.email ? (
					<Field label={copy.email.address} error={fieldError}>
						{(control) => (
							<Input
								{...control}
								type="email"
								autoComplete="email"
								value={draft.address}
								onChange={(event) => change({ address: event.target.value })}
								onBlur={() => setTouched(true)}
							/>
						)}
					</Field>
				) : (
					<NeedsSetup text={copy.email.missing} action={copy.email.setup} />
				))}
			{(draft.kind === 'discord' || draft.kind === 'webhook') && (
				<Field label={copy[draft.kind].url} hint={copy[draft.kind].hint} error={fieldError}>
					{(control) => (
						<Input
							{...control}
							type="url"
							inputMode="url"
							placeholder="https://"
							autoComplete="off"
							spellCheck={false}
							value={draft.url}
							className="font-data"
							onChange={(event) => change({ url: event.target.value })}
							onBlur={() => setTouched(true)}
						/>
					)}
				</Field>
			)}
			{draft.kind && !missing && (
				<>
					<div aria-live="polite" className="text-sm empty:hidden">
						{probe.isPending ? (
							<Status level="busy">{notificationsCopy.channels.testing}</Status>
						) : blocked ? (
							<Status level="critical">
								{notificationsCopy.channels.testFailed(blocked)}
							</Status>
						) : (
							tested && <Status level="success">{sentText(draft)}</Status>
						)}
					</div>
					{needsCode && (
						<Field
							label={copy.email.code}
							hint={copy.email.codeHint}
							error={
								code.length >= 6 && !isCode(code)
									? copy.fieldErrors.code
									: undefined
							}
						>
							{(control) => (
								<Input
									{...control}
									inputMode="numeric"
									autoComplete="one-time-code"
									maxLength={6}
									value={code}
									className="w-32 font-data tracking-widest"
									onChange={(event) => setCode(event.target.value)}
								/>
							)}
						</Field>
					)}
					<Field
						label={copy.name}
						error={draft.name.trim() === '' ? copy.fieldErrors.name : undefined}
					>
						{(control) => (
							<Input
								{...control}
								value={draft.name}
								maxLength={100}
								onChange={(event) =>
									setDraft((current) => ({
										...current,
										name: event.target.value,
									}))
								}
							/>
						)}
					</Field>
				</>
			)}
		</FormDialog>
	)
}
