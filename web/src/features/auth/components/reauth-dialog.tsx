import { IconFingerprint } from '@tabler/icons-react'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import { useLocation } from '@tanstack/react-router'
import { useState, useSyncExternalStore } from 'react'

import { apiErrorCode } from '$api/api-error'
import { Button } from '@ui/button'
import { Dialog, DialogContent, DialogDescription, DialogTitle } from '@ui/dialog'

import { accountApi } from '../api/account-api'
import { authApi } from '../api/auth-api'
import { authCopy as copy, authErrorMessage, byMethods, fillAuth } from '../copy'
import { isCeremonyCancelled, passkeysAvailable, signInWithPasskey } from '../engine/passkeys'
import { reauthStore } from '../engine/reauth-store'
import { SESSION_KEY } from '../hooks/use-session'
import { ProviderIcon } from './provider-icon'

export const ReauthDialog = () => {
	const open = useSyncExternalStore(reauthStore.subscribe, reauthStore.isOpen)
	const client = useQueryClient()
	const location = useLocation()
	const [busy, setBusy] = useState(false)
	const [error, setError] = useState<string | null>(null)
	const identities = useQuery({
		queryKey: ['auth', 'reauth-identities'],
		queryFn: accountApi.identities,
		enabled: open,
		retry: false,
	})
	const passkeys = useQuery({
		queryKey: ['auth', 'reauth-passkeys'],
		queryFn: accountApi.passkeys,
		enabled: open,
		retry: false,
	})

	const close = (confirmed: boolean) => {
		setError(null)
		setBusy(false)
		reauthStore.settle(confirmed)
	}

	const confirmWithPasskey = async () => {
		setBusy(true)
		setError(null)
		try {
			await signInWithPasskey('reauth')
			await client.invalidateQueries({ queryKey: SESSION_KEY })
			close(true)
		} catch (failure) {
			setBusy(false)
			setError(
				isCeremonyCancelled(failure)
					? copy.errors.cancelled
					: authErrorMessage(apiErrorCode(failure)),
			)
		}
	}

	const hasPasskey = (passkeys.data?.length ?? 0) > 0 && passkeysAvailable()

	return (
		<Dialog open={open} onOpenChange={(next) => !next && close(false)}>
			<DialogContent
				closeLabel={copy.reauth.cancel}
				className="w-[min(26rem,calc(100vw-2rem))]"
			>
				<DialogTitle>{copy.reauth.title}</DialogTitle>
				<DialogDescription>
					{byMethods(copy.reauth.description, {
						passkey: hasPasskey,
						providers: (identities.data?.length ?? 0) > 0,
					})}
				</DialogDescription>
				<div className="flex flex-col gap-2 pt-1">
					{hasPasskey && (
						<Button disabled={busy} onClick={() => void confirmWithPasskey()}>
							<IconFingerprint aria-hidden="true" />
							{copy.reauth.passkey}
						</Button>
					)}
					{identities.data?.map((identity) => (
						<Button key={identity.id} variant="outline" asChild>
							<a
								href={authApi.oauthStartUrl(identity.provider.slug, {
									intent: 'reauth',
									returnTo: location.href,
								})}
							>
								<ProviderIcon icon={identity.provider.icon} />
								{fillAuth(copy.reauth.provider, { name: identity.provider.name })}
							</a>
						</Button>
					))}
					{error && (
						<p role="alert" className="text-sm text-destructive">
							{error}
						</p>
					)}
					<Button variant="ghost" onClick={() => close(false)}>
						{copy.reauth.cancel}
					</Button>
				</div>
			</DialogContent>
		</Dialog>
	)
}
