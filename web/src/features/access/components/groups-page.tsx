import { IconPlus } from '@tabler/icons-react'
import { Link } from '@tanstack/react-router'
import { useState } from 'react'

import { PageHeader, PageLoading, PageNotice } from '@ui/page-layout'
import { useCan } from '#/auth'
import { Button } from '@ui/button'

import { accessApi } from '../api/access-api'
import { accessCopy as copy, fillIn } from '../copy'
import { useAccessMutation, useAccessQuery } from '../hooks/use-access'
import { NameForm } from './name-form'

export const GroupsPage = () => {
	const groups = useAccessQuery(['groups'], accessApi.groups)
	const canCreate = useCan('manage_access')
	const [open, setOpen] = useState(false)
	const create = useAccessMutation(accessApi.createGroup, () => copy.common.created)
	const list = groups.data ?? []

	return (
		<>
			<PageHeader
				title={copy.groups.title}
				description={copy.groups.description}
				actions={
					canCreate && (
						<Button size="sm" onClick={() => setOpen(true)}>
							<IconPlus aria-hidden="true" />
							{copy.groups.new}
						</Button>
					)
				}
			/>
			{open && (
				<NameForm
					title={copy.groups.new}
					intro={copy.groups.description}
					submitLabel={copy.common.create}
					pending={create.isPending}
					onCancel={() => setOpen(false)}
					onSubmit={(value) => create.mutate(value, { onSuccess: () => setOpen(false) })}
				/>
			)}
			{groups.isPending && <PageLoading />}
			{groups.data && list.length === 0 && (
				<PageNotice
					title={copy.groups.empty}
					action={
						canCreate && (
							<Button size="sm" onClick={() => setOpen(true)}>
								<IconPlus aria-hidden="true" />
								{copy.groups.new}
							</Button>
						)
					}
				>
					{copy.groups.emptyHint}
				</PageNotice>
			)}
			{list.length > 0 && (
				<ul className="flex flex-col divide-y rounded-lg border">
					{list.map((group) => (
						<li key={group.id}>
							<Link
								to="/admin/access/groups/$groupId"
								params={{ groupId: group.id }}
								className="flex flex-wrap items-center justify-between gap-2 px-4 py-3 text-sm outline-none hover:bg-accent/50 focus-visible:ring-2 focus-visible:ring-ring"
							>
								<span className="flex flex-col">
									<span className="font-medium">{group.name}</span>
									{group.description && (
										<span className="text-muted-foreground">
											{group.description}
										</span>
									)}
								</span>
								<span className="text-xs text-muted-foreground">
									{fillIn(copy.groups.memberCount, { count: group.members ?? 0 })}
								</span>
							</Link>
						</li>
					))}
				</ul>
			)}
		</>
	)
}
