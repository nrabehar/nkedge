import { Button } from '@ui/button'
import { ConfirmButton } from '@ui/confirm-button'

import type { View, ViewQuery } from '../api/schemas'
import { marketsCopy } from '../copy'
import { conditionText } from '../engine/condition-text'
import { useRemoveView, useSaveView } from '../hooks/use-markets'

import { ListAlertButton } from './list-alert-button'

const { scan: copy, views: viewCopy } = marketsCopy

export const ScanSummary = ({
	view,
	query,
	edited,
	onEdit,
	onReset,
	onRemoved,
}: {
	view: View | undefined
	query: ViewQuery
	edited: boolean
	onEdit: () => void
	onReset: () => void
	onRemoved: () => void
}) => {
	const save = useSaveView()
	const remove = useRemoveView()
	const own = view !== undefined && view.name !== null
	const { conditions } = query
	if (conditions.length === 0 && !own && !(edited && view)) return null
	return (
		<div className="flex flex-wrap items-center gap-x-4 gap-y-2">
			{conditions.length > 0 && (
				<p className="flex min-w-0 flex-1 flex-wrap items-center gap-x-2 gap-y-1.5 text-sm">
					<span className="text-muted-foreground">
						{query.match === 'all' || conditions.length === 1 ? copy.all : copy.any}
					</span>
					{conditions.map((condition, index) => (
						<span key={index} className="rounded-md bg-muted px-2 py-0.5">
							{conditionText(condition)}
						</span>
					))}
				</p>
			)}
			<div className="flex flex-wrap items-center gap-2">
				{view && !edited && conditions.length > 0 && <ListAlertButton view={view} />}
				{edited && (
					<Button size="sm" variant="ghost" onClick={onReset}>
						{view ? viewCopy.reset : copy.clear}
					</Button>
				)}
				{own && edited && (
					<Button
						size="sm"
						disabled={save.isPending}
						onClick={() =>
							save.mutate(
								{ id: view.id, body: { name: view.name ?? '', query } },
								{ onSuccess: onReset },
							)
						}
					>
						{viewCopy.save}
					</Button>
				)}
				{(own || conditions.length > 0) && (
					<Button size="sm" variant="outline" onClick={onEdit}>
						{own ? viewCopy.edit : edited ? viewCopy.saveAs : copy.change}
					</Button>
				)}
				{own && (
					<ConfirmButton
						compact
						label={viewCopy.remove}
						title={viewCopy.confirm(view.name ?? '')}
						action={viewCopy.remove}
						onConfirm={async () => {
							await remove.mutateAsync(view.id)
							onRemoved()
						}}
					/>
				)}
			</div>
		</div>
	)
}
