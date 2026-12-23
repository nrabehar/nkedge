import { IconFingerprint } from '@tabler/icons-react'
import { useId, useState } from 'react'

import { apiErrorCode } from '$api/api-error'
import { Button } from '@ui/button'
import { Input } from '@ui/input'

import { authCopy as copy, authErrorMessage } from '../copy'
import { isCeremonyCancelled, signUpWithPasskey } from '../engine/passkeys'

export const SignUpForm = ({
	invitation,
	onDone,
}: {
	invitation?: string
	onDone: () => Promise<void>
}) => {
	const id = useId()
	const [name, setName] = useState('')
	const [busy, setBusy] = useState(false)
	const [error, setError] = useState<string | null>(null)

	return (
		<form
			className="flex flex-col gap-3"
			onSubmit={(event) => {
				event.preventDefault()
				setBusy(true)
				setError(null)
				signUpWithPasskey(name.trim(), invitation, copy.signup.passkeyName)
					.then(onDone)
					.catch((failure: unknown) => {
						setBusy(false)
						setError(
							isCeremonyCancelled(failure)
								? copy.errors.cancelled
								: authErrorMessage(apiErrorCode(failure)),
						)
					})
			}}
		>
			<label htmlFor={id} className="flex flex-col gap-1.5 text-sm">
				{copy.signup.displayName}
				<Input
					id={id}
					value={name}
					autoComplete="name"
					maxLength={80}
					onChange={(event) => setName(event.target.value)}
				/>
			</label>
			<Button type="submit" variant="outline" disabled={busy || name.trim() === ''}>
				<IconFingerprint aria-hidden="true" />
				{copy.signup.create}
			</Button>
			{error && (
				<p role="alert" className="text-sm text-destructive">
					{error}
				</p>
			)}
		</form>
	)
}
