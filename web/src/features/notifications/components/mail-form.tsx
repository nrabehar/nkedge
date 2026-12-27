import { useState } from 'react'

import { Button } from '@ui/button'
import { Field } from '@ui/field'
import { FormDialog } from '@ui/form-dialog'
import { Input } from '@ui/input'
import { Status } from '@ui/status'

import {
	MAIL_SECURITY,
	notificationAdminApi,
	type MailInput,
	type Senders,
} from '../api/notification-admin-api'
import { notificationsCopy } from '../copy'
import { isCode } from '../engine/channel-draft'
import { mailDraftOf, mailInputOf, withSecurity, type MailDraft } from '../engine/mail-draft'
import { notificationKeys } from '../hooks/notification-keys'
import { notificationsError, useNotificationsMutation } from '../hooks/use-notifications-mutation'

import { ChoiceField } from './choice-field'

const copy = notificationsCopy.mailForm

const TEXT_FIELDS = [
	{ key: 'user', type: 'text', hint: copy.userHint },
	{ key: 'password', type: 'password', hint: undefined },
	{ key: 'from', type: 'email', hint: undefined },
	{ key: 'sendTo', type: 'email', hint: undefined },
] as const

export const MailForm = ({ saved, onClose }: { saved: Senders['email']; onClose: () => void }) => {
	const [draft, setDraft] = useState<MailDraft>(() => mailDraftOf(saved))
	const [code, setCode] = useState('')
	const [tested, setTested] = useState<{ input: MailInput; proof: string }>()
	const test = useNotificationsMutation(
		async (input: MailInput) => ({
			input,
			proof: (await notificationAdminApi.testMail(input)).proof,
		}),
		{ refresh: [...notificationKeys.admin, 'none'], quiet: true },
	)
	const save = useNotificationsMutation(notificationAdminApi.saveMail, {
		refresh: ['notifications'],
		success: copy.saved,
		quiet: true,
	})
	const change = (next: MailDraft) => {
		setDraft(next)
		setTested(undefined)
		test.reset()
	}
	const input = mailInputOf(draft)
	const ready = tested !== undefined && isCode(code)

	return (
		<FormDialog
			title={copy.title}
			description={copy.intro}
			submitLabel={copy.save}
			pending={save.isPending}
			disabled={!ready}
			disabledReason={tested ? copy.typeCode : input ? copy.testFirst : copy.fill}
			error={save.isError ? notificationsError(save.error) : undefined}
			extraAction={
				<Button
					type="button"
					size="sm"
					variant="outline"
					disabled={!input || test.isPending}
					onClick={() => input && test.mutate(input, { onSuccess: setTested })}
				>
					{test.isPending ? notificationsCopy.channels.testing : copy.test}
				</Button>
			}
			onClose={onClose}
			onSubmit={() =>
				tested &&
				save.mutate({ ...tested, code: code.trim() }, { onSuccess: () => onClose() })
			}
		>
			<div className="grid gap-4 sm:grid-cols-[minmax(0,1fr)_6rem_minmax(0,14rem)]">
				<Field label={copy.host}>
					{(control) => (
						<Input
							{...control}
							value={draft.host}
							autoComplete="off"
							spellCheck={false}
							placeholder="smtp.example.com"
							className="font-data"
							onChange={(event) => change({ ...draft, host: event.target.value })}
						/>
					)}
				</Field>
				<Field label={copy.port}>
					{(control) => (
						<Input
							{...control}
							inputMode="numeric"
							value={draft.port}
							className="font-data"
							onChange={(event) => change({ ...draft, port: event.target.value })}
						/>
					)}
				</Field>
				<ChoiceField
					label={copy.security}
					value={draft.security}
					names={copy.securities}
					order={MAIL_SECURITY}
					onChange={(security) => change(withSecurity(draft, security))}
				/>
			</div>
			<div className="grid gap-4 sm:grid-cols-2">
				{TEXT_FIELDS.map(({ key, type, hint }) => (
					<Field
						key={key}
						label={copy[key]}
						hint={key === 'password' && saved ? copy.passwordKept : hint}
					>
						{(control) => (
							<Input
								{...control}
								type={type}
								autoComplete={key === 'password' ? 'new-password' : 'off'}
								value={draft[key]}
								onChange={(event) =>
									change({ ...draft, [key]: event.target.value })
								}
							/>
						)}
					</Field>
				))}
			</div>
			<div aria-live="polite" className="text-sm empty:hidden">
				{test.isError && (
					<Status level="critical">
						{notificationsCopy.channels.testFailed(notificationsError(test.error))}
					</Status>
				)}
				{tested && <Status level="success">{copy.sent(tested.input.sendTo)}</Status>}
			</div>
			{tested && (
				<Field label={copy.code}>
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
		</FormDialog>
	)
}
