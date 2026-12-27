import { useInfiniteQuery } from '@tanstack/react-query'
import { useState } from 'react'

import { PAGE_ROWS, showsFilters } from '$/listing'
import { AuditList } from '#/auth'
import { Button } from '@ui/button'
import { PageHeader, PageLoading, PageNotice } from '@ui/page-layout'
import { Segmented } from '@ui/segmented'
import { Switch } from '@ui/switch'

import { accessApi } from '../api/access-api'
import { accessCopy } from '../copy'

const copy = accessCopy.audit
const TOPICS = ['all', 'auth', 'access', 'account', 'admin'] as const
type Topic = (typeof TOPICS)[number]

export const AuditPage = () => {
	const [topic, setTopic] = useState<Topic>('all')
	const [refused, setRefused] = useState(false)
	const filter = {
		action: topic === 'all' ? undefined : `${topic}.`,
		outcome: refused ? 'denied' : undefined,
		limit: PAGE_ROWS,
	}
	const events = useInfiniteQuery({
		queryKey: ['access', 'audit', filter],
		queryFn: ({ pageParam }) => accessApi.audit({ ...filter, before: pageParam }),
		initialPageParam: undefined as string | undefined,
		getNextPageParam: (last) =>
			last.length === PAGE_ROWS ? last.at(-1)?.at.toISOString() : undefined,
		retry: false,
	})
	const list = events.data?.pages.flat() ?? []
	const filtering = topic !== 'all' || refused

	return (
		<>
			<PageHeader title={copy.title} description={copy.description} />
			{showsFilters(list.length, filtering) && (
				<div className="flex flex-wrap items-center justify-between gap-x-6 gap-y-3">
					<Segmented
						label={copy.topic}
						value={topic}
						options={TOPICS.map((value) => ({ value, label: copy.topics[value] }))}
						onChange={setTopic}
						className="max-w-full"
					/>
					<div className="flex items-center gap-2.5 text-sm">
						<span aria-hidden="true">{copy.refused}</span>
						<Switch checked={refused} label={copy.refused} onChange={setRefused} />
					</div>
				</div>
			)}
			{events.isPending && <PageLoading />}
			{events.isError && <PageNotice>{accessCopy.errors.generic}</PageNotice>}
			{events.data &&
				list.length === 0 &&
				(filtering ? (
					<PageNotice
						action={
							<Button
								size="sm"
								variant="outline"
								onClick={() => {
									setTopic('all')
									setRefused(false)
								}}
							>
								{copy.showAll}
							</Button>
						}
					>
						{copy.noMatch}
					</PageNotice>
				) : (
					<PageNotice title={copy.emptyTitle}>{copy.empty}</PageNotice>
				))}
			{list.length > 0 && <AuditList events={list} showActor />}
			{events.hasNextPage && (
				<Button
					variant="outline"
					className="self-center"
					disabled={events.isFetchingNextPage}
					onClick={() => void events.fetchNextPage()}
				>
					{copy.loadMore}
				</Button>
			)}
		</>
	)
}
