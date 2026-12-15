import { useState } from 'react'

import { cn } from '$/cn'
import { Dialog, DialogContent, DialogDescription, DialogTitle } from '@ui/dialog'
import { Input } from '@ui/input'

import { groupBuiltins } from '../library/script-library'
import { compileCached } from '../engine/compile-cache'
import { useWorkbenchCopy } from '../locales'
import type { UserScript } from '../state/workbench-state'

type IndicatorsDialogProps = {
	open: boolean
	onOpenChange: (open: boolean) => void
	scripts: readonly UserScript[]
	onAdd: (scriptId: string) => void
}

type Tab = 'builtin' | 'mine'

const Row = ({ label, onClick }: { label: string; onClick: () => void }) => (
	<li>
		<button
			type="button"
			onClick={onClick}
			className="w-full cursor-pointer rounded-md px-2 py-1.5 text-left text-sm outline-none hover:bg-muted focus-visible:bg-muted"
		>
			{label}
		</button>
	</li>
)

export const IndicatorsDialog = ({ open, onOpenChange, scripts, onAdd }: IndicatorsDialogProps) => {
	const { indicators: copy } = useWorkbenchCopy()
	const [tab, setTab] = useState<Tab>('builtin')
	const [filter, setFilter] = useState('')
	const groups = groupBuiltins(filter)
	const needle = filter.trim().toLowerCase()
	const mine = scripts.filter(
		(script) =>
			script.name.toLowerCase().includes(needle) && !compileCached(script.source).tool,
	)

	const add = (id: string) => {
		onAdd(id)
		onOpenChange(false)
	}

	return (
		<Dialog open={open} onOpenChange={onOpenChange}>
			<DialogContent closeLabel={copy.title} className="h-[32rem]">
				<DialogTitle>{copy.title}</DialogTitle>
				<DialogDescription className="sr-only">{copy.description}</DialogDescription>
				<Input
					value={filter}
					onChange={(event) => setFilter(event.target.value)}
					placeholder={copy.search}
					aria-label={copy.search}
				/>
				<div role="tablist" className="flex gap-1 border-b">
					{(['builtin', 'mine'] as const).map((id) => (
						<button
							key={id}
							type="button"
							role="tab"
							aria-selected={tab === id}
							onClick={() => setTab(id)}
							className={cn(
								'-mb-px cursor-pointer border-b-2 px-3 py-1.5 text-sm outline-none focus-visible:text-foreground',
								tab === id
									? 'border-ring text-foreground'
									: 'border-transparent text-muted-foreground hover:text-foreground',
							)}
						>
							{copy[id]}
						</button>
					))}
				</div>
				<div role="tabpanel" className="min-h-0 flex-1 overflow-y-auto">
					{tab === 'builtin' && (
						<>
							{groups.map((group) => (
								<section key={group.category} className="mb-3">
									<h3 className="px-2 py-1 text-xs font-medium tracking-wide text-muted-foreground uppercase">
										{copy.categories[group.category]}
									</h3>
									<ul>
										{group.scripts.map((script) => (
											<Row
												key={script.id}
												label={script.name}
												onClick={() => add(script.id)}
											/>
										))}
									</ul>
								</section>
							))}
							{groups.length === 0 && (
								<p className="px-2 py-6 text-center text-sm text-muted-foreground">
									{copy.empty}
								</p>
							)}
						</>
					)}
					{tab === 'mine' && (
						<>
							<ul>
								{mine.map((script) => (
									<Row
										key={script.id}
										label={script.name}
										onClick={() => add(script.id)}
									/>
								))}
							</ul>
							{mine.length === 0 && (
								<p className="px-2 py-6 text-center text-sm text-muted-foreground">
									{scripts.length === 0 ? copy.noScripts : copy.empty}
								</p>
							)}
						</>
					)}
				</div>
			</DialogContent>
		</Dialog>
	)
}
