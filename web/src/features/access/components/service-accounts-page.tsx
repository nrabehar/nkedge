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

export const ServiceAccountsPage = () => {
	const accounts = useAccessQuery(['service-accounts'], accessApi.serviceAccounts)
	const canCreate = useCan('manage_integrations')
	const [open, setOpen] = useState(false)
	const create = useAccessMutation(accessApi.createServiceAccount, () => copy.common.created)
	const list = accounts.data ?? []

	return (
		<>
			<PageHeader
				title={copy.serviceAccounts.title}
				description={copy.serviceAccounts.description}
				actions={
					canCreate &&
					list.length > 0 && (
						<Button size="sm" onClick={() => setOpen(true)}>
							<IconPlus aria-hidden="true" />
							{copy.serviceAccounts.new}
						</Button>
					)
				}
			/>
			{open && (
				<NameForm
					title={copy.serviceAccounts.new}
					intro={copy.serviceAccounts.description}
					submitLabel={copy.common.create}
					pending={create.isPending}
					onCancel={() => setOpen(false)}
					onSubmit={(value) => create.mutate(value, { onSuccess: () => setOpen(false) })}
				/>
			)}
			{accounts.isPending && <PageLoading />}
			{accounts.data && list.length === 0 && (
				<PageNotice
					title={copy.serviceAccounts.empty}
					action={
						canCreate && (
							<Button size="sm" onClick={() => setOpen(true)}>
								<IconPlus aria-hidden="true" />
								{copy.serviceAccounts.new}
							</Button>
						)
					}
				>
					{copy.serviceAccounts.emptyHint}
				</PageNotice>
			)}
			{list.length > 0 && (
				<ul className="flex flex-col divide-y rounded-lg border">
					{list.map((account) => (
						<li key={account.id}>
							<Link
								to="/admin/access/service-accounts/$accountId"
								params={{ accountId: account.id }}
								className="flex flex-wrap items-center justify-between gap-2 px-4 py-3 text-sm outline-none hover:bg-accent/50 focus-visible:ring-2 focus-visible:ring-ring"
							>
								<span className="flex flex-col">
									<span className="flex items-center gap-2 font-medium">
										{account.name}
										{account.disabled && (
											<span className="rounded-md bg-muted px-1.5 py-0.5 text-[0.7rem] text-muted-foreground">
												{copy.common.disabled}
											</span>
										)}
									</span>
									{account.description && (
										<span className="text-muted-foreground">
											{account.description}
										</span>
									)}
								</span>
								<span className="text-xs text-muted-foreground">
									{fillIn(copy.serviceAccounts.activeTokens, {
										count: account.activeTokens,
									})}
								</span>
							</Link>
						</li>
					))}
				</ul>
			)}
		</>
	)
}
