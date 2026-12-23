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
import { Button } from '@ui/button'

import { accessApi } from '../api/access-api'
import { words } from '#/auth/engine/describe-grant'
import { useAccessModel } from '#/auth/hooks/use-model'

import { accessCopy as copy, fillIn } from '../copy'
import { grantableRelations, membershipRelation } from '../engine/model'
import { useAccessMutation, useAccessQuery } from '../hooks/use-access'
import { GrantForm } from './grant-form'
import { GrantList } from './grant-list'
import { NameForm } from './name-form'

const GROUP = 'group'
const HELD = '#held'

export const GroupPage = ({ groupId }: { groupId: string }) => {
	const navigate = useNavigate()
	const [adding, setAdding] = useState<string | null>(null)
	const model = useAccessModel()
	const [editing, setEditing] = useState(false)
	const groups = useAccessQuery(['groups'], accessApi.groups)
	const onGroup = useAccessQuery(['relationships', 'group', groupId], () =>
		accessApi.relationships({ objectType: GROUP, objectId: groupId }),
	)
	const held = useAccessQuery(['relationships', 'held', groupId], () =>
		accessApi.relationships({ subjectType: GROUP, subjectId: groupId }),
	)
	const update = useAccessMutation(
		(value: { name: string; description: string }) => accessApi.updateGroup(groupId, value),
		() => copy.common.saved,
	)
	const remove = useAccessMutation(
		() => accessApi.removeGroup(groupId),
		() => copy.common.deleted,
	)

	if (groups.isPending) return <AdminLoading />
	const group = groups.data?.find((item) => item.id === groupId)
	if (!group) return <AdminNotice>{copy.errors.generic}</AdminNotice>
	const rows = onGroup.data ?? []
	const relations = model.data ? grantableRelations(model.data, GROUP) : []
	const membership = model.data ? membershipRelation(model.data, GROUP) : undefined

	return (
		<>
			<AdminHeader
				trail={[
					<Link key="groups" to="/admin/access/groups">
						{copy.groups.title}
					</Link>,
					group.name,
				]}
				title={group.name}
				description={group.description || undefined}
				actions={
					<>
						{!editing && (
							<Button size="sm" variant="outline" onClick={() => setEditing(true)}>
								{copy.common.edit}
							</Button>
						)}
						<ConfirmButton
							label={copy.common.delete}
							question={copy.groups.deleteQuestion}
							onConfirm={() =>
								remove.mutate(undefined, {
									onSuccess: () => void navigate({ to: '/admin/access/groups' }),
								})
							}
						/>
					</>
				}
			/>
			{editing && (
				<NameForm
					initial={{ name: group.name, description: group.description }}
					submitLabel={copy.common.save}
					pending={update.isPending}
					onCancel={() => setEditing(false)}
					onSubmit={(value) =>
						update.mutate(value, { onSuccess: () => setEditing(false) })
					}
				/>
			)}

			{relations.map((relation) => {
				const rowsFor = rows.filter((row) => row.relation === relation.name)
				return (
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
								object={{ type: GROUP, id: groupId }}
								relation={relation.name}
								onDone={() => setAdding(null)}
							/>
						)}
						<GrantList rows={rowsFor} showObject={false} />
					</AdminSection>
				)
			})}

			{membership && (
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
							subject={{ type: GROUP, id: groupId, relation: membership }}
							onDone={() => setAdding(null)}
						/>
					)}
					<GrantList rows={held.data ?? []} showSubject={false} />
				</AdminSection>
			)}
		</>
	)
}
