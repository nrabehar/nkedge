import { accountApi } from '../../api/account-api'
import { accountCopy as copy, fillAuth } from '../../copy'
import { describeGrant } from '../../engine/describe-grant'
import { actionName } from '../../engine/plain-access'
import { formatMoment } from '../../engine/moment'
import { useAccountQuery } from '../../hooks/use-account'
import { Empty, Section, Tag } from './section'

export const AccessSection = () => {
	const access = useAccountQuery('access', accountApi.access)
	const data = access.data

	return (
		<Section id="access" title={copy.access.title} description={copy.access.description}>
			{data && (
				<div className="grid gap-6 md:grid-cols-2">
					<div className="flex flex-col gap-2">
						<h3 className="text-sm font-medium">{copy.access.permissions}</h3>
						{data.permissions.length === 0 ? (
							<Empty>{copy.access.none}</Empty>
						) : (
							<ul className="flex flex-wrap gap-1.5">
								{data.permissions.map((permission) => (
									<li key={permission}>
										<Tag>{actionName('platform', permission)}</Tag>
									</li>
								))}
							</ul>
						)}
					</div>
					<div className="flex flex-col gap-2">
						<h3 className="text-sm font-medium">{copy.access.grants}</h3>
						{data.relationships.length === 0 ? (
							<Empty>{copy.access.none}</Empty>
						) : (
							<ul className="flex flex-col gap-1 text-sm">
								{data.relationships.map((grant) => (
									<li
										key={grant.id}
										className="flex flex-wrap items-center gap-2"
									>
										<span>{describeGrant(grant)}</span>
										{grant.objectType !== 'platform' && (
											<span className="font-mono text-xs text-muted-foreground">
												{grant.objectId}
											</span>
										)}
										{grant.expiresAt && (
											<span className="text-xs text-muted-foreground">
												{fillAuth(copy.access.expires, {
													date: formatMoment(grant.expiresAt),
												})}
											</span>
										)}
									</li>
								))}
							</ul>
						)}
					</div>
				</div>
			)}
		</Section>
	)
}
