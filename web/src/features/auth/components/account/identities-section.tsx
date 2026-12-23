import { useQuery } from '@tanstack/react-query'

import { ConfirmButton } from '#/admin/components/confirm-button'
import { Button } from '@ui/button'

import { accountApi } from '../../api/account-api'
import { authApi } from '../../api/auth-api'
import { accountCopy as copy, fillAuth } from '../../copy'
import { formatMoment } from '../../engine/moment'
import { useAccountMutation, useAccountQuery } from '../../hooks/use-account'
import { ProviderIcon } from '../provider-icon'
import { Empty, Row, Rows, Section, Tag } from './section'

export const IdentitiesSection = () => {
	const identities = useAccountQuery('identities', accountApi.identities)
	const providers = useQuery({ queryKey: ['auth', 'providers'], queryFn: authApi.providers })
	const unlink = useAccountMutation(
		(id: string) => accountApi.unlink(id),
		() => copy.removed,
	)
	const list = identities.data ?? []
	const linked = new Set(list.map((identity) => identity.provider.slug))
	const available = (providers.data?.providers ?? []).filter(
		(provider) => !linked.has(provider.slug),
	)

	return (
		<Section
			id="identities"
			title={copy.identities.title}
			description={copy.identities.description}
			actions={available.map((provider) => (
				<Button key={provider.slug} size="sm" variant="outline" asChild>
					<a
						href={authApi.oauthStartUrl(provider.slug, {
							intent: 'link',
							returnTo: '/account',
						})}
					>
						<ProviderIcon icon={provider.icon} />
						{fillAuth(copy.identities.link, { name: provider.name })}
					</a>
				</Button>
			))}
		>
			{identities.data && list.length === 0 && <Empty>{copy.identities.empty}</Empty>}
			{list.length > 0 && (
				<Rows>
					{list.map((identity) => (
						<Row
							key={identity.id}
							title={
								<>
									<ProviderIcon
										icon={identity.provider.icon}
										className="size-4"
									/>
									{identity.provider.name}
									{identity.email && (
										<span className="font-normal text-muted-foreground">
											{identity.email}
										</span>
									)}
									{identity.email && !identity.emailVerified && (
										<Tag>{copy.profile.unverified}</Tag>
									)}
								</>
							}
							meta={
								<span>
									{copy.passkeys.used}{' '}
									{identity.lastUsedAt
										? formatMoment(identity.lastUsedAt)
										: copy.never}
								</span>
							}
							actions={
								<ConfirmButton
									compact
									label={fillAuth(copy.identities.unlink, {
										name: identity.provider.name,
									})}
									onConfirm={() => unlink.mutate(identity.id)}
								/>
							}
						/>
					))}
				</Rows>
			)}
		</Section>
	)
}
