import { useInfiniteQuery } from '@tanstack/react-query'
import { useState } from 'react'

import { PageHeader, PageLoading, PageNotice } from '@ui/page-layout'
import { useDebounced } from '$/use-debounced'
import { AuditList } from '#/auth'
import { Button } from '@ui/button'
import { Input } from '@ui/input'
import { Select } from '@ui/select'

import { accessApi } from '../api/access-api'
import { accessCopy as copy } from '../copy'

const PAGE = 100
const OUTCOMES = ['any', 'success', 'failure', 'denied'] as const

export const AuditPage = () => {
	const [action, setAction] = useState('')
	const [outcome, setOutcome] = useState<string>('any')
	const prefix = useDebounced(action.trim(), 300)
	const filter = {
		action: prefix || undefined,
		outcome: outcome === 'any' ? undefined : outcome,
		limit: PAGE,
	}
	const events = useInfiniteQuery({
		queryKey: ['access', 'audit', filter],
		queryFn: ({ pageParam }) => accessApi.audit({ ...filter, before: pageParam }),
		initialPageParam: undefined as string | undefined,
		getNextPageParam: (last) =>
			last.length === PAGE ? last.at(-1)?.at.toISOString() : undefined,
		retry: false,
	})
	const list = events.data?.pages.flat() ?? []

	return (
		<>
			<PageHeader title={copy.audit.title} description={copy.audit.description} />
			<div className="flex flex-wrap gap-2">
				<Input
					aria-label={copy.audit.action}
					placeholder={copy.audit.action}
					value={action}
					className="max-w-xs font-mono"
					onChange={(event) => setAction(event.target.value)}
				/>
				<Select
					aria-label={copy.audit.outcome}
					value={outcome}
					className="w-40"
					onValueChange={setOutcome}
				>
					{OUTCOMES.map((item) => (
						<option key={item} value={item}>
							{copy.audit.outcomes[item]}
						</option>
					))}
				</Select>
			</div>
			{events.isPending && <PageLoading />}
			{events.data && list.length === 0 && <PageNotice>{copy.audit.empty}</PageNotice>}
			{list.length > 0 && <AuditList events={list} showActor />}
			{events.hasNextPage && (
				<div>
					<Button
						size="sm"
						variant="outline"
						disabled={events.isFetchingNextPage}
						onClick={() => void events.fetchNextPage()}
					>
						{copy.common.loadMore}
					</Button>
				</div>
			)}
		</>
	)
}
