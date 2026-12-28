import { Link } from '@tanstack/react-router'

import { Button } from '@ui/button'
import { PageHeader, PageLoading, PageNotice, PageTabs, pageTab } from '@ui/page-layout'

import { accountApi } from '../api/account-api'
import { accountCopy as copy, authCopy } from '../copy'
import { ACCOUNT_TABS, type AccountTab } from '../engine/account-tab'
import { useAccountQuery } from '../hooks/use-account'
import { useSession } from '../hooks/use-session'
import { AccessSection } from './account/access-section'
import { ActivitySection } from './account/activity-section'
import { DataSection } from './account/data-section'
import { DevicesSection } from './account/devices-section'
import { IdentitiesSection } from './account/identities-section'
import { PasskeysSection } from './account/passkeys-section'
import { ProfileSection } from './account/profile-section'
import { SavedWorkSection } from './account/saved-work-section'
import { SessionsSection } from './account/sessions-section'
import { TokensSection } from './account/tokens-section'

const UserAccount = ({ tab }: { tab: AccountTab }) => {
	const profile = useAccountQuery('profile', accountApi.profile)
	return (
		<>
			<PageTabs label={copy.title}>
				{ACCOUNT_TABS.map((item) => (
					<Link
						key={item}
						to="/account"
						search={{ tab: item }}
						aria-current={item === tab ? 'page' : undefined}
						className={pageTab(item === tab)}
					>
						{copy.tabs[item]}
					</Link>
				))}
			</PageTabs>
			<div className="flex flex-col gap-8">
				{tab === 'profile' && (
					<>
						{profile.data ? <ProfileSection profile={profile.data} /> : <PageLoading />}
						<SavedWorkSection />
						<AccessSection />
						<DataSection />
					</>
				)}
				{tab === 'signin' && (
					<>
						<PasskeysSection />
						<IdentitiesSection />
						<DevicesSection />
						<SessionsSection />
					</>
				)}
				{tab === 'tokens' && <TokensSection />}
				{tab === 'activity' && <ActivitySection />}
			</div>
		</>
	)
}

export const AccountPage = ({ tab }: { tab: AccountTab }) => {
	const session = useSession()
	const principal = session.data?.principal

	return (
		<div className="mx-auto flex w-full max-w-4xl flex-col gap-8">
			<PageHeader title={copy.title} description={copy.description} />
			{principal?.type === 'user' ? (
				<UserAccount tab={tab} />
			) : (
				<>
					<PageNotice
						action={
							<Button asChild size="sm">
								<Link to="/login">{authCopy.menu.signIn}</Link>
							</Button>
						}
					>
						{copy.devNotice}
					</PageNotice>
					<SavedWorkSection />
				</>
			)}
		</div>
	)
}
