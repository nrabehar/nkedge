import type { ReactNode } from 'react'

import { Button } from '@ui/button'
import { PageLoading } from '@ui/page-layout'

import { fundamentalsCopy } from '../copy'

type QueryLike = { isPending: boolean; isError: boolean; refetch: () => unknown }

export const DataState = ({
	query,
	empty,
	emptyText = fundamentalsCopy.data.empty,
	children,
}: {
	query: QueryLike
	empty: boolean
	emptyText?: string
	children: ReactNode
}) => {
	if (query.isPending) return <PageLoading />
	if (query.isError)
		return (
			<div
				role="alert"
				className="flex items-center gap-3 rounded-lg border border-dashed px-4 py-6 text-sm"
			>
				<span className="text-muted-foreground">{fundamentalsCopy.data.failed}</span>
				<Button size="sm" variant="outline" onClick={() => void query.refetch()}>
					{fundamentalsCopy.data.retry}
				</Button>
			</div>
		)
	if (empty)
		return (
			<p className="rounded-lg border border-dashed px-4 py-6 text-sm text-muted-foreground">
				{emptyText}
			</p>
		)
	return children
}
