import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { Link, useNavigate } from '@tanstack/react-router'

import { apiErrorCode } from '$api/api-error'
import { env } from '$config/env'
import { Button } from '@ui/button'
import { toast } from '@ui/toast-manager'

import { authApi } from '../api/auth-api'
import { authCopy as copy, authErrorMessage, fillAuth } from '../copy'
import { describeGrant } from '../engine/describe-grant'
import { formatMoment } from '../engine/moment'
import { passkeysAvailable } from '../engine/passkeys'
import { SESSION_KEY, useSession } from '../hooks/use-session'
import { AuthShell, Divider } from './auth-shell'
import { ProviderIcon } from './provider-icon'
import { SignUpForm } from './sign-up-form'

export const InvitePage = ({ code }: { code: string }) => {
	const client = useQueryClient()
	const navigate = useNavigate()
	const session = useSession()
	const preview = useQuery({
		queryKey: ['auth', 'invitation', code],
		queryFn: () => authApi.invitation(code),
		retry: false,
	})
	const providers = useQuery({ queryKey: ['auth', 'providers'], queryFn: authApi.providers })
	const accept = useMutation({
		mutationFn: () => authApi.acceptInvitation(code),
		onSuccess: async () => {
			toast.success(copy.invite.accepted)
			await client.invalidateQueries({ queryKey: SESSION_KEY })
			await navigate({ to: '/' })
		},
		onError: (error) => toast.error(authErrorMessage(apiErrorCode(error))),
	})

	const finish = async () => {
		await client.invalidateQueries({ queryKey: SESSION_KEY })
		await navigate({ to: '/' })
	}

	const invitation = preview.data
	const principal = session.data?.principal
	const user = principal?.type === 'user' ? principal.user : null

	if (preview.isPending) return <AuthShell title={copy.invite.title}>{null}</AuthShell>

	if (!invitation?.valid) {
		const reason = invitation?.reason ?? 'not_found'
		return (
			<AuthShell title={copy.invite.title} description={copy.invite.invalid[reason]}>
				<Button asChild variant="outline">
					<Link to="/login">{copy.login.title}</Link>
				</Button>
			</AuthShell>
		)
	}

	return (
		<AuthShell
			title={copy.invite.title}
			description={fillAuth(copy.invite.valid, { app: env.appName })}
		>
			<div className="flex flex-col gap-2 rounded-lg border p-4 text-sm">
				{invitation.note && <p>{invitation.note}</p>}
				{invitation.email && (
					<p className="text-muted-foreground">
						{fillAuth(copy.invite.forEmail, { email: invitation.email })}
					</p>
				)}
				{invitation.grants && invitation.grants.length > 0 && (
					<div className="flex flex-col gap-1">
						<span className="text-muted-foreground">{copy.invite.grants}</span>
						<ul className="flex flex-wrap gap-1.5">
							{invitation.grants.map((grant) => (
								<li
									key={`${grant.objectType}:${grant.objectId}#${grant.relation}`}
									className="rounded-md bg-muted px-2 py-0.5 text-xs font-medium"
								>
									{describeGrant(grant)}
								</li>
							))}
						</ul>
					</div>
				)}
				{invitation.expiresAt && (
					<p className="text-xs text-muted-foreground">
						{fillAuth(copy.invite.expires, {
							date: formatMoment(invitation.expiresAt),
						})}
					</p>
				)}
			</div>

			{user ? (
				<div className="flex flex-col gap-3">
					<p className="text-sm text-muted-foreground">
						{fillAuth(copy.invite.signedInAs, { name: user.displayName })}
					</p>
					<Button disabled={accept.isPending} onClick={() => accept.mutate()}>
						{copy.invite.accept}
					</Button>
				</div>
			) : (
				<div className="flex flex-col gap-4">
					{passkeysAvailable() && <SignUpForm invitation={code} onDone={finish} />}
					{(providers.data?.providers.length ?? 0) > 0 && (
						<>
							<Divider label={copy.invite.or} />
							{providers.data?.providers.map((provider) => (
								<Button key={provider.slug} variant="outline" asChild>
									<a
										href={authApi.oauthStartUrl(provider.slug, {
											invitation: code,
											returnTo: '/',
										})}
									>
										<ProviderIcon icon={provider.icon} />
										{fillAuth(copy.login.continueWith, { name: provider.name })}
									</a>
								</Button>
							))}
						</>
					)}
					<Button asChild variant="ghost">
						<Link to="/login" search={{ return_to: `/invite/${code}` }}>
							{copy.login.title}
						</Link>
					</Button>
				</div>
			)}
		</AuthShell>
	)
}
