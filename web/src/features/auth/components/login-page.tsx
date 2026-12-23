import { IconFingerprint, IconInfoCircle } from '@tabler/icons-react'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import { Link, useRouter } from '@tanstack/react-router'
import { useEffect, useEffectEvent, useId, useState } from 'react'

import { apiErrorCode } from '$api/api-error'
import { Button } from '@ui/button'
import { Input } from '@ui/input'

import { authApi } from '../api/auth-api'
import { authCopy as copy, authErrorMessage, byMethods, fillAuth } from '../copy'
import {
	isCeremonyCancelled,
	passkeysAvailable,
	signInWithPasskey,
	stopPasskeyAutofill,
	watchPasskeyAutofill,
} from '../engine/passkeys'
import { safeReturnPath } from '../engine/return-path'
import { SESSION_KEY, useSession } from '../hooks/use-session'
import { AuthShell, Divider } from './auth-shell'
import { ProviderIcon } from './provider-icon'
import { SignUpForm } from './sign-up-form'

export const LoginPage = ({ returnTo, error }: { returnTo?: string; error?: string }) => {
	const target = safeReturnPath(returnTo)
	const router = useRouter()
	const client = useQueryClient()
	const session = useSession()
	const providers = useQuery({ queryKey: ['auth', 'providers'], queryFn: authApi.providers })
	const usernameId = useId()
	const [busy, setBusy] = useState(false)
	const [message, setMessage] = useState<string | null>(error ? authErrorMessage(error) : null)
	const supported = passkeysAvailable()

	const finish = async () => {
		await client.invalidateQueries({ queryKey: SESSION_KEY })
		router.history.push(target)
	}

	const onAutofill = useEffectEvent(async () => finish())

	useEffect(() => {
		if (!supported) return undefined
		let active = true
		watchPasskeyAutofill()
			.then(async (signedIn) => {
				if (signedIn && active) await onAutofill()
			})
			.catch((failure: unknown) => {
				if (active && !isCeremonyCancelled(failure)) {
					setMessage(authErrorMessage(apiErrorCode(failure)))
				}
			})
		return () => {
			active = false
			stopPasskeyAutofill()
		}
	}, [supported])

	const passkey = async () => {
		setBusy(true)
		setMessage(null)
		try {
			await signInWithPasskey('signin')
			await finish()
		} catch (failure) {
			setBusy(false)
			setMessage(
				isCeremonyCancelled(failure)
					? copy.errors.cancelled
					: authErrorMessage(apiErrorCode(failure)),
			)
		}
	}

	const list = providers.data?.providers ?? []
	const signup = providers.data?.signup

	return (
		<AuthShell
			title={copy.login.title}
			description={byMethods(copy.login.description, {
				passkey: supported,
				providers: list.length > 0,
			})}
		>
			{session.data?.devBypass && (
				<div className="flex items-start gap-2 rounded-lg border border-warning/40 p-3 text-sm">
					<IconInfoCircle
						aria-hidden="true"
						className="mt-0.5 size-4 shrink-0 text-warning"
					/>
					<div className="flex flex-col gap-1">
						<p>{copy.login.devBypass}</p>
						<Link to="/" className="font-medium underline underline-offset-4">
							{copy.login.backToApp}
						</Link>
					</div>
				</div>
			)}

			{message && (
				<p
					role="alert"
					className="rounded-lg border border-destructive/40 p-3 text-sm text-destructive"
				>
					{message}
				</p>
			)}

			<div className="flex flex-col gap-3">
				{supported ? (
					<>
						<label htmlFor={usernameId} className="sr-only">
							{copy.login.username}
						</label>
						<Input
							id={usernameId}
							name="username"
							autoComplete="username webauthn"
							placeholder={copy.login.usernamePlaceholder}
							className="text-center"
						/>
						<Button size="lg" disabled={busy} onClick={() => void passkey()}>
							<IconFingerprint aria-hidden="true" />
							{copy.login.passkey}
						</Button>
						<p className="text-center text-xs text-muted-foreground">
							{copy.login.passkeyHint}
						</p>
					</>
				) : (
					<p className="text-center text-sm text-muted-foreground">
						{copy.login.unsupported}
					</p>
				)}
			</div>

			{list.length > 0 && (
				<div className="flex flex-col gap-3">
					<Divider label={copy.login.providers} />
					{list.map((provider) => (
						<Button key={provider.slug} variant="outline" size="lg" asChild>
							<a href={authApi.oauthStartUrl(provider.slug, { returnTo: target })}>
								<ProviderIcon icon={provider.icon} />
								{fillAuth(copy.login.continueWith, { name: provider.name })}
							</a>
						</Button>
					))}
				</div>
			)}

			{signup && signup !== 'closed' && (
				<div className="flex flex-col gap-3 border-t pt-6">
					<h2 className="text-sm font-medium">{copy.login.signupTitle}</h2>
					{signup === 'open' && supported ? (
						<>
							<p className="text-sm text-muted-foreground">{copy.login.signupOpen}</p>
							<SignUpForm onDone={finish} />
						</>
					) : (
						<p className="text-sm text-muted-foreground">
							{copy.login.signupInvitation}
						</p>
					)}
				</div>
			)}
		</AuthShell>
	)
}
