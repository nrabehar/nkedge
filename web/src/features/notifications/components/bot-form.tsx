import { useState } from 'react'

import { Button } from '@ui/button'
import { Field } from '@ui/field'
import { FormDialog } from '@ui/form-dialog'
import { Input } from '@ui/input'
import { Status } from '@ui/status'

import { notificationAdminApi, type BotInput, type Senders } from '../api/notification-admin-api'
import { notificationsCopy } from '../copy'
import { notificationKeys } from '../hooks/notification-keys'
import { notificationsError, useNotificationsMutation } from '../hooks/use-notifications-mutation'

const copy = notificationsCopy.botForm
const TOKEN = /^\d+:[A-Za-z0-9_-]{20,}$/
const PUBLIC_API = 'https://api.telegram.org'

export const BotForm = ({
	saved,
	onClose,
}: {
	saved: Senders['telegram']
	onClose: () => void
}) => {
	const [token, setToken] = useState('')
	const [apiUrl, setApiUrl] = useState(saved?.apiUrl ?? PUBLIC_API)
	const [tested, setTested] = useState<{ input: BotInput; username: string; proof: string }>()
	const test = useNotificationsMutation(
		async (input: BotInput) => ({ input, ...(await notificationAdminApi.testBot(input)) }),
		{ refresh: [...notificationKeys.admin, 'none'], quiet: true },
	)
	const save = useNotificationsMutation(notificationAdminApi.saveBot, {
		refresh: ['notifications'],
		success: copy.saved,
		quiet: true,
	})
	const clear = () => {
		setTested(undefined)
		test.reset()
	}
	const typed = token.trim()
	const tokenOk = typed === '' ? saved !== null : TOKEN.test(typed)
	const canTest = tokenOk && URL.canParse(apiUrl)

	return (
		<FormDialog
			title={copy.title}
			description={copy.intro}
			submitLabel={copy.save}
			pending={save.isPending}
			disabled={!tested}
			disabledReason={copy.testFirst}
			error={save.isError ? notificationsError(save.error) : undefined}
			extraAction={
				<Button
					type="button"
					size="sm"
					variant="outline"
					disabled={!canTest || test.isPending}
					onClick={() =>
						test.mutate(
							{ token: typed || undefined, apiUrl: apiUrl.trim() },
							{ onSuccess: setTested },
						)
					}
				>
					{test.isPending ? copy.testing : copy.test}
				</Button>
			}
			onClose={onClose}
			onSubmit={() => tested && save.mutate(tested, { onSuccess: () => onClose() })}
		>
			<Field
				label={copy.token}
				hint={saved ? copy.tokenKept : undefined}
				error={typed !== '' && !tokenOk ? copy.tokenError : undefined}
			>
				{(control) => (
					<Input
						{...control}
						type="password"
						autoComplete="new-password"
						spellCheck={false}
						value={token}
						className="font-data"
						onChange={(event) => {
							setToken(event.target.value)
							clear()
						}}
					/>
				)}
			</Field>
			<div aria-live="polite" className="text-sm empty:hidden">
				{test.isError && <Status level="critical">{notificationsError(test.error)}</Status>}
				{tested && <Status level="success">{copy.found(tested.username)}</Status>}
			</div>
			<details className="group rounded-lg border px-4 py-3">
				<summary className="cursor-pointer text-sm font-medium select-none group-open:mb-4">
					{copy.advanced}
				</summary>
				<Field label={copy.apiUrl} hint={copy.apiUrlHint}>
					{(control) => (
						<Input
							{...control}
							type="url"
							value={apiUrl}
							className="font-data"
							onChange={(event) => {
								setApiUrl(event.target.value)
								clear()
							}}
						/>
					)}
				</Field>
			</details>
		</FormDialog>
	)
}
