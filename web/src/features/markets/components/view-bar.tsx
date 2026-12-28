import { IconPlus } from '@tabler/icons-react'

import { cn } from '$/cn'
import { Button } from '@ui/button'

import type { View } from '../api/schemas'
import { marketsCopy } from '../copy'

const copy = marketsCopy.views

export const viewName = (view: View): string => view.name ?? copy.ready[view.id]?.name ?? view.id

const Chip = ({
	label,
	hint,
	count,
	selected,
	onClick,
}: {
	label: string
	hint?: string | undefined
	count: number | undefined
	selected: boolean
	onClick: () => void
}) => (
	<button
		type="button"
		aria-pressed={selected}
		title={hint}
		onClick={onClick}
		className={cn(
			'inline-flex h-8 shrink-0 cursor-pointer items-center gap-2 rounded-full border px-3 text-sm whitespace-nowrap transition-colors outline-none focus-visible:ring-2 focus-visible:ring-ring',
			selected
				? 'border-foreground bg-foreground text-background'
				: 'bg-card hover:border-foreground/30',
			!selected && count === 0 && 'text-muted-foreground',
		)}
	>
		{label}
		{count !== undefined && (
			<span
				className={cn(
					'font-data text-xs tabular-nums',
					selected ? 'text-background/70' : 'text-muted-foreground',
				)}
			>
				{count}
			</span>
		)}
	</button>
)

export const ViewBar = ({
	views,
	total,
	selected,
	onSelect,
	onCreate,
}: {
	views: readonly View[]
	total: number
	selected: string | undefined
	onSelect: (id: string | undefined) => void
	onCreate: () => void
}) => (
	<div
		role="group"
		aria-label={copy.label}
		className="no-scrollbar flex gap-2 max-md:-mx-4 max-md:overflow-x-auto max-md:px-4 md:flex-wrap"
	>
		<Chip
			label={copy.all}
			count={total}
			selected={selected === undefined}
			onClick={() => onSelect(undefined)}
		/>
		{views.map((view) => (
			<Chip
				key={view.id}
				label={viewName(view)}
				hint={view.name === null ? copy.ready[view.id]?.hint : undefined}
				count={view.query.conditions.length > 0 ? view.count : undefined}
				selected={view.id === selected}
				onClick={() => onSelect(view.id)}
			/>
		))}
		<Button variant="outline" className="shrink-0 rounded-full" onClick={onCreate}>
			<IconPlus aria-hidden="true" />
			{copy.create}
		</Button>
	</div>
)
