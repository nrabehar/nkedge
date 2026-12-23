import { IconPlus } from '@tabler/icons-react'
import { Link, useNavigate } from '@tanstack/react-router'
import { useState } from 'react'

import {
	AdminHeader,
	AdminLoading,
	AdminNotice,
	AdminSection,
} from '#/admin/components/admin-header'
import { ConfirmButton } from '#/admin/components/confirm-button'
import type { CreatedToken } from '#/auth/api/schemas'
import { TokenForm, TokenReveal } from '#/auth/components/token-form'
import { TokenRows } from '#/auth/components/token-rows'
import { words } from '#/auth/engine/describe-grant'
import { useAccessModel } from '#/auth/hooks/use-model'
import { Button } from '@ui/button'

import { accessApi } from '../api/access-api'
import type { TokenInput } from '#/auth/api/schemas'
import { accessCopy as copy, fillIn } from '../copy'
import { grantableRelations } from '../engine/model'
import { useAccessMutation, useAccessQuery } from '../hooks/use-access'
import { GrantForm } from './grant-form'
import { GrantList } from './grant-list'
import { NameForm } from './name-form'

const TYPE = 'service_account'
const HELD = '#held'

export const ServiceAccountPage = ({ accountId }: { accountId: string }) => {
	const navigate = useNavigate()
	const model = useAccessModel()
	const [editing, setEditing] = useState(false)
	const [adding, setAdding] = useState<string | null>(null)
	const [tokenOpen, setTokenOpen] = useState(false)
	const [created, setCreated] = useState<CreatedToken | null>(null)
	const accounts = useAccessQuery(['service-accounts'], accessApi.serviceAccounts)
	const tokens = useAccessQuery(['service-accounts', accountId, 'tokens'], () =>
		accessApi.serviceAccountTokens(accountId),
	)
	const onAccount = useAccessQuery(['relationships', TYPE, accountId], () =>
		accessApi.relationships({ objectType: TYPE, objectId: accountId }),
	)
	const held = useAccessQuery(['relationships', 'held', accountId], () =>
		accessApi.relationships({ subjectType: TYPE, subjectId: accountId }),
	)
	const update = useAccessMutation(
		(body: { name?: string; description?: string; disabled?: boolean }) =>
			accessApi.updateServiceAccount(accountId, body),
		() => copy.common.saved,
	)
	const remove = useAccessMutation(
		() => accessApi.removeServiceAccount(accountId),
		() => copy.common.deleted,
	)
	const createToken = useAccessMutation((input: TokenInput) =>
		accessApi.createServiceAccountToken(accountId, input),
	)
	const revokeToken = useAccessMutation(
		(tokenId: string) => accessApi.revokeServiceAccountToken(accountId, tokenId),
		() => copy.common.revoked,
	)

	if (accounts.isPending) return <AdminLoading />
	const account = accounts.data?.find((item) => item.id === accountId)
	if (!account) return <AdminNotice>{copy.errors.generic}</AdminNotice>
	const relations = model.data ? grantableRelations(model.data, TYPE) : []
	const rows = onAccount.data ?? []
	const active = (tokens.data ?? []).filter((token) => !token.revokedAt)

	return (
		<>
			<AdminHeader
				trail={[
					<Link key="accounts" to="/admin/access/service-accounts">
						{copy.serviceAccounts.title}
					</Link>,
					account.name,
				]}
				title={account.name}
				description={account.description || undefined}
				meta={
					account.disabled && (
						<span className="text-warning">{copy.serviceAccounts.disabledNote}</span>
					)
				}
				actions={
					<>
						{!editing && (
							<Button size="sm" variant="outline" onClick={() => setEditing(true)}>
								{copy.common.edit}
							</Button>
						)}
						<Button
							size="sm"
							variant="outline"
							onClick={() => update.mutate({ disabled: !account.disabled })}
						>
							{account.disabled ? copy.common.enable : copy.common.disable}
						</Button>
						<ConfirmButton
							label={copy.common.delete}
							question={copy.serviceAccounts.deleteQuestion}
							onConfirm={() =>
								remove.mutate(undefined, {
									onSuccess: () =>
										void navigate({ to: '/admin/access/service-accounts' }),
								})
							}
						/>
					</>
				}
			/>
			{editing && (
				<NameForm
					initial={{ name: account.name, description: account.description }}
					submitLabel={copy.common.save}
					pending={update.isPending}
					onCancel={() => setEditing(false)}
					onSubmit={(value) =>
						update.mutate(value, { onSuccess: () => setEditing(false) })
					}
				/>
			)}

			<AdminSection
				title={copy.serviceAccounts.tokens}
				actions={
					!tokenOpen &&
					!created && (
						<Button size="sm" onClick={() => setTokenOpen(true)}>
							<IconPlus aria-hidden="true" />
							{copy.common.create}
						</Button>
					)
				}
			>
				{created && <TokenReveal created={created} onDone={() => setCreated(null)} />}
				{tokenOpen && (
					<TokenForm
						pending={createToken.isPending}
						onCancel={() => setTokenOpen(false)}
						onSubmit={(input) =>
							createToken.mutate(input, {
								onSuccess: (result) => {
									setTokenOpen(false)
									setCreated(result)
								},
							})
						}
					/>
				)}
				{active.length > 0 && (
					<TokenRows
						tokens={active}
						onRevoke={(tokenId) => revokeToken.mutate(tokenId)}
					/>
				)}
			</AdminSection>

			{relations.map((relation) => (
				<AdminSection
					key={relation.name}
					title={words(relation.name)}
					actions={
						adding !== relation.name && (
							<Button
								size="sm"
								variant="outline"
								onClick={() => setAdding(relation.name)}
							>
								<IconPlus aria-hidden="true" />
								{fillIn(copy.groups.add, { relation: words(relation.name) })}
							</Button>
						)
					}
				>
					{adding === relation.name && (
						<GrantForm
							object={{ type: TYPE, id: accountId }}
							relation={relation.name}
							onDone={() => setAdding(null)}
						/>
					)}
					<GrantList
						rows={rows.filter((row) => row.relation === relation.name)}
						showObject={false}
					/>
				</AdminSection>
			))}

			<AdminSection
				title={copy.groups.held}
				actions={
					adding !== HELD && (
						<Button size="sm" variant="outline" onClick={() => setAdding(HELD)}>
							<IconPlus aria-hidden="true" />
							{copy.grants.add}
						</Button>
					)
				}
			>
				{adding === HELD && (
					<GrantForm
						subject={{ type: TYPE, id: accountId, relation: '' }}
						onDone={() => setAdding(null)}
					/>
				)}
				<GrantList rows={held.data ?? []} showSubject={false} />
			</AdminSection>
		</>
	)
}
