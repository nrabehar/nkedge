import { IconPlus } from '@tabler/icons-react'
import { Link, useNavigate } from '@tanstack/react-router'
import { useState } from 'react'

import { PageHeader, PageLoading, PageNotice, PageSection } from '@ui/page-layout'
import { ConfirmButton } from '@ui/confirm-button'
import { Button } from '@ui/button'

import { accessApi } from '../api/access-api'
import { roleName, useAccessModel } from '#/auth'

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

	if (groups.isPending) return <PageLoading />
	const group = groups.data?.find((item) => item.id === groupId)
	if (!group) return <PageNotice>{copy.errors.generic}</PageNotice>
	const rows = onGroup.data ?? []
	const relations = model.data ? grantableRelations(model.data, GROUP) : []
	const membership = model.data ? membershipRelation(model.data, GROUP) : undefined

	return (
		<>
			<PageHeader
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
							title={`${copy.common.delete} ${group.name}?`}
							phrase={group.name}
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
					title={`${copy.common.edit} ${group.name}`}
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
					<PageSection
						key={relation.name}
						title={roleName(GROUP, relation.name)}
						actions={
							adding !== relation.name && (
								<Button
									size="sm"
									variant="outline"
									onClick={() => setAdding(relation.name)}
								>
									<IconPlus aria-hidden="true" />
									{fillIn(copy.groups.add, {
										relation: roleName(GROUP, relation.name),
									})}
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
					</PageSection>
				)
			})}

			{membership && (
				<PageSection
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
				</PageSection>
			)}
		</>
	)
}
