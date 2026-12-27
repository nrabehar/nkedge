import { IconUserPlus } from '@tabler/icons-react'
import { Link } from '@tanstack/react-router'
import { useState } from 'react'

import { PageHeader, PageLoading, PageNotice } from '@ui/page-layout'
import { showsFilters } from '$/listing'
import { useDebounced } from '$/use-debounced'
import { formatMoment, formatRelative, useCan } from '#/auth'
import { cn } from '$/cn'
import { Button } from '@ui/button'
import { Input } from '@ui/input'
import { Segmented } from '@ui/segmented'

import { accessApi } from '../api/access-api'
import { accessCopy as copy, fillIn } from '../copy'
import { useAccessQuery } from '../hooks/use-access'

const STATUSES = ['all', 'active', 'suspended'] as const

export const UsersPage = () => {
	const [text, setText] = useState('')
	const [status, setStatus] = useState<(typeof STATUSES)[number]>('all')
	const [now] = useState(() => Date.now())
	const q = useDebounced(text.trim(), 250)
	const canInvite = useCan('manage_access')
	const users = useAccessQuery(['users', q, status], () =>
		accessApi.users({ q: q || undefined, status: status === 'all' ? undefined : status }),
	)
	const list = users.data ?? []

	return (
		<>
			<PageHeader
				title={copy.users.title}
				description={copy.users.description}
				actions={
					canInvite && (
						<Button size="sm" asChild>
							<Link to="/admin/access/invitations">
								<IconUserPlus aria-hidden="true" />
								{copy.users.invite}
							</Link>
						</Button>
					)
				}
			/>
			{showsFilters(list.length, text !== '' || status !== 'all') && (
				<div className="flex flex-wrap items-center gap-3">
					<Input
						type="search"
						aria-label={copy.users.search}
						placeholder={copy.users.search}
						value={text}
						className="max-w-xs"
						onChange={(event) => setText(event.target.value)}
					/>
					<Segmented
						label={copy.users.statusLabel}
						value={status}
						options={STATUSES.map((value) => ({
							value,
							label: copy.users.status[value],
						}))}
						onChange={setStatus}
					/>
				</div>
			)}
			{users.isPending && <PageLoading />}
			{users.data &&
				list.length === 0 &&
				(q !== '' || status !== 'all' ? (
					<p className="py-4 text-sm text-muted-foreground">{copy.users.noMatch}</p>
				) : (
					<PageNotice
						title={copy.users.emptyTitle}
						action={
							canInvite && (
								<Button asChild>
									<Link to="/admin/access/invitations">
										<IconUserPlus aria-hidden="true" />
										{copy.users.invite}
									</Link>
								</Button>
							)
						}
					>
						{copy.users.empty}
					</PageNotice>
				))}
			{list.length > 0 && (
				<div className="relative overflow-x-auto">
					<table className="w-full min-w-[44rem] border-b text-sm">
						<caption className="sr-only">{copy.users.title}</caption>
						<thead>
							<tr className="text-left text-xs text-muted-foreground">
								<th scope="col" className="pr-6 pb-2 font-normal">
									{copy.common.name}
								</th>
								<th scope="col" className="pr-6 pb-2 font-normal">
									{copy.users.methods}
								</th>
								<th scope="col" className="pr-6 pb-2 font-normal">
									{copy.users.lastSignIn}
								</th>
							</tr>
						</thead>
						<tbody>
							{list.map((user) => (
								<tr
									key={user.id}
									className={cn(
										'border-t',
										user.status === 'suspended' && 'text-muted-foreground',
									)}
								>
									<th scope="row" className="py-3 pr-6 text-left font-normal">
										<Link
											to="/admin/access/users/$userId"
											params={{ userId: user.id }}
											className="rounded-sm font-medium outline-none hover:underline focus-visible:ring-2 focus-visible:ring-ring"
										>
											{user.displayName}
										</Link>
										{user.owner && (
											<span className="ml-2 rounded-md bg-muted px-1.5 py-0.5 text-[0.7rem] text-muted-foreground">
												{copy.users.owner}
											</span>
										)}
										{user.status === 'suspended' && (
											<span className="ml-2 rounded-md bg-warning/10 px-1.5 py-0.5 text-[0.7rem] text-warning">
												{copy.users.status.suspended}
											</span>
										)}
										{user.email && (
											<span className="block text-xs text-muted-foreground">
												{user.email}
											</span>
										)}
									</th>
									<td className="py-3 pr-6 text-muted-foreground">
										{[
											fillIn(copy.users.passkeys, {
												count: user.counts.passkeys,
											}),
											fillIn(copy.users.identities, {
												count: user.counts.identities,
											}),
											user.counts.devices > 0
												? fillIn(copy.users.devices, {
														count: user.counts.devices,
													})
												: null,
										]
											.filter(Boolean)
											.join(' · ')}
									</td>
									<td className="py-3 pr-6 whitespace-nowrap text-muted-foreground">
										{user.lastSignInAt ? (
											<time title={formatMoment(user.lastSignInAt)}>
												{formatRelative(user.lastSignInAt, now)}
											</time>
										) : (
											copy.common.never
										)}
									</td>
								</tr>
							))}
						</tbody>
					</table>
				</div>
			)}
		</>
	)
}
