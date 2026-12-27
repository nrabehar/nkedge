import { IconPlus } from '@tabler/icons-react'
import { Link } from '@tanstack/react-router'
import { useState } from 'react'

import { useAiProviders } from '#/ai'
import { useCan } from '#/auth'
import { useMacroSources } from '#/fundamentals'
import { Button } from '@ui/button'
import { ConfirmButton } from '@ui/confirm-button'
import { PageHeader, PageLoading, PageNotice } from '@ui/page-layout'

import { adminApi } from '../api/admin-api'
import { formatAge, formatMoment } from '../engine/collection'
import { secretUsers, type SecretUser } from '../engine/setup'
import { useAdminMutation, useSecrets, useSources } from '../hooks/use-admin'
import { adminCopy as copy, count, fill } from '../copy'
import { SecretDialog } from './secret-dialog'

const userLink =
	'rounded-sm underline decoration-border underline-offset-4 outline-none hover:decoration-foreground focus-visible:ring-2 focus-visible:ring-ring'

const OPENS = {
	source: 'manage_sources',
	ai: 'manage_ai',
	macro: 'manage_fundamentals',
} as const satisfies Record<SecretUser['kind'], string>

const UserLink = ({ user }: { user: SecretUser }) => {
	const canOpen = useCan(OPENS[user.kind])
	if (!canOpen) return user.name
	return user.kind === 'source' ? (
		<Link to="/admin/sources/$sourceId" params={{ sourceId: user.id }} className={userLink}>
			{user.name}
		</Link>
	) : (
		<Link to={user.kind === 'ai' ? '/admin/ai' : '/admin/fundamentals'} className={userLink}>
			{user.name}
		</Link>
	)
}

type Editing = { replacing: string | undefined }

export const SecretsPage = () => {
	const secrets = useSecrets()
	const sources = useSources()
	const aiProviders = useAiProviders()
	const macroSources = useMacroSources()
	const [editing, setEditing] = useState<Editing>()
	const [now] = useState(() => Date.now())
	const users = secretUsers(sources.data ?? [], aiProviders.data ?? [], macroSources.data ?? [])
	const usageKnown = sources.isSuccess && aiProviders.isSuccess && macroSources.isSuccess

	const remove = useAdminMutation((secret: string) => adminApi.deleteSecret(secret), {
		success: () => copy.common.deleted,
	})
	const list = (secrets.data ?? []).toSorted((a, b) => a.name.localeCompare(b.name))
	const add = (
		<Button size="sm" onClick={() => setEditing({ replacing: undefined })}>
			<IconPlus aria-hidden="true" />
			{copy.secrets.add}
		</Button>
	)

	return (
		<>
			<PageHeader
				title={copy.secrets.title}
				description={copy.secrets.description}
				meta={
					list.length > 0 && (
						<span>
							{count(list.length, copy.secrets.stored.one, copy.secrets.stored.many)}
						</span>
					)
				}
				actions={list.length > 0 && add}
			/>
			{editing && (
				<SecretDialog
					replacing={editing.replacing}
					taken={new Set(list.map((secret) => secret.name))}
					onClose={() => setEditing(undefined)}
				/>
			)}
			{secrets.isPending && <PageLoading />}
			{secrets.data?.length === 0 && (
				<PageNotice title={copy.secrets.emptyTitle} action={add}>
					{copy.secrets.empty}
				</PageNotice>
			)}

			{list.length > 0 && (
				<div className="relative overflow-x-auto">
					<table className="w-full min-w-[40rem] border-b text-sm">
						<caption className="sr-only">{copy.secrets.title}</caption>
						<thead>
							<tr className="text-left text-xs text-muted-foreground">
								<th scope="col" className="pr-6 pb-2 font-normal">
									{copy.secrets.name}
								</th>
								<th scope="col" className="pr-6 pb-2 font-normal">
									{copy.secrets.endsWith}
								</th>
								<th scope="col" className="pr-6 pb-2 font-normal">
									{copy.secrets.usedBy}
								</th>
								<th scope="col" className="pr-6 pb-2 font-normal">
									{copy.common.updated}
								</th>
								<th scope="col" className="pb-2">
									<span className="sr-only">{copy.common.actions}</span>
								</th>
							</tr>
						</thead>
						<tbody>
							{list.map((secret) => {
								const usedBy = users.get(secret.name) ?? []
								return (
									<tr key={secret.name} className="border-t">
										<th
											scope="row"
											className="py-3 pr-6 text-left font-mono font-medium"
										>
											{secret.name}
										</th>
										<td className="py-3 pr-6 font-mono text-muted-foreground">
											{secret.hint}
										</td>
										<td className="py-3 pr-6">
											{usedBy.length === 0 ? (
												<span className="text-muted-foreground">
													{usageKnown ? copy.secrets.unused : '—'}
												</span>
											) : (
												<span className="flex flex-wrap gap-x-3 gap-y-1">
													{usedBy.map((user) => (
														<UserLink key={user.id} user={user} />
													))}
												</span>
											)}
										</td>
										<td className="py-3 pr-6 whitespace-nowrap text-muted-foreground">
											<time
												dateTime={secret.updatedAt.toISOString()}
												title={formatMoment(secret.updatedAt)}
											>
												{formatAge(secret.updatedAt, now)}
											</time>
										</td>
										<td className="py-2 text-right whitespace-nowrap">
											<Button
												variant="ghost"
												size="sm"
												aria-label={fill(copy.secrets.replaceOne, {
													name: secret.name,
												})}
												onClick={() =>
													setEditing({ replacing: secret.name })
												}
											>
												{copy.secrets.replace}
											</Button>
											<ConfirmButton
												compact
												label={`${copy.common.delete} ${secret.name}`}
												question={
													usageKnown
														? copy.secrets.deleteUnused
														: copy.secrets.deleteUnknown
												}
												blocked={
													usedBy.length > 0 &&
													fill(copy.secrets.deleteUsed, {
														users: usedBy
															.map((user) => user.name)
															.join(', '),
													})
												}
												onConfirm={() => remove.mutate(secret.name)}
											/>
										</td>
									</tr>
								)
							})}
						</tbody>
					</table>
				</div>
			)}
		</>
	)
}
