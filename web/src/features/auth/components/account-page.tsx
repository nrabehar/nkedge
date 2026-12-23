import { Link } from '@tanstack/react-router'

import { Button } from '@ui/button'

import { accountApi } from '../api/account-api'
import { accountCopy as copy, authCopy } from '../copy'
import { useAccountQuery } from '../hooks/use-account'
import { useSession } from '../hooks/use-session'
import { AccessSection } from './account/access-section'
import { ActivitySection } from './account/activity-section'
import { DataSection } from './account/data-section'
import { DevicesSection } from './account/devices-section'
import { IdentitiesSection } from './account/identities-section'
import { PasskeysSection } from './account/passkeys-section'
import { ProfileSection } from './account/profile-section'
import { SessionsSection } from './account/sessions-section'
import { TokensSection } from './account/tokens-section'

const UserAccount = () => {
	const profile = useAccountQuery('profile', accountApi.profile)
	if (!profile.data) return null
	return (
		<>
			<ProfileSection profile={profile.data} />
			<PasskeysSection />
			<IdentitiesSection />
			<SessionsSection />
			<DevicesSection />
			<TokensSection />
			<AccessSection />
			<ActivitySection />
			<DataSection />
		</>
	)
}

export const AccountPage = () => {
	const session = useSession()
	const principal = session.data?.principal

	return (
		<div className="mx-auto flex w-full max-w-4xl flex-col gap-8">
			<header className="flex flex-col gap-1">
				<h1 className="text-2xl font-semibold tracking-tight">{copy.title}</h1>
				<p className="text-sm text-muted-foreground">{copy.description}</p>
			</header>
			{principal?.type === 'user' ? (
				<UserAccount />
			) : (
				<div className="flex flex-col items-start gap-3 rounded-lg border border-dashed p-6 text-sm text-muted-foreground">
					<p>{copy.devNotice}</p>
					<Button asChild size="sm">
						<Link to="/login">{authCopy.menu.signIn}</Link>
					</Button>
				</div>
			)}
		</div>
	)
}
