import { useState } from 'react'

import { cn } from '$/cn'
import { Dialog, DialogContent, DialogDescription, DialogTitle } from '@ui/dialog'
import { Input } from '@ui/input'

import { useLanguage } from '@/shared/i18n'
import { useCatalog } from '../library/catalog'
import { categoryLabel, groupBuiltins } from '../library/script-library'
import { compileCached } from '../engine/compile-cache'
import { useWorkbenchCopy } from '../locales'
import type { UserScript } from '../state/workbench-state'

type IndicatorsDialogProps = {
	open: boolean
	onOpenChange: (open: boolean) => void
	scripts: readonly UserScript[]
	onAdd: (scriptId: string) => void
}

type View = string

const SCRIPT_KINDS = ['indicator', 'strategy']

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
	useCatalog()
	const { current: language } = useLanguage()
	const [view, setView] = useState<View>('all')
	const [filter, setFilter] = useState('')
	const groups = groupBuiltins(filter)
	const shown = view === 'all' ? groups : groups.filter((group) => group.category === view)
	const sections: { id: View; label: string }[] = [
		{ id: 'all', label: copy.all },
		...groups.map((group) => ({
			id: group.category,
			label: categoryLabel(copy.categories, group.category, language, SCRIPT_KINDS),
		})),
		{ id: 'mine', label: copy.mine },
	]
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
				<div className="flex min-h-0 flex-1 gap-3">
					<nav
						aria-label={copy.title}
						className="flex w-36 shrink-0 flex-col gap-0.5 border-r pr-2"
					>
						{sections.map((section) => (
							<button
								key={section.id}
								type="button"
								aria-current={view === section.id}
								onClick={() => setView(section.id)}
								className={cn(
									'cursor-pointer rounded-md px-2 py-1.5 text-left text-sm outline-none focus-visible:bg-muted',
									view === section.id
										? 'bg-muted text-foreground'
										: 'text-muted-foreground hover:bg-muted/60 hover:text-foreground',
								)}
							>
								{section.label}
							</button>
						))}
					</nav>
					<div className="min-h-0 flex-1 overflow-y-auto">
						{view !== 'mine' &&
							shown.map((group) => (
								<section key={group.category} className="mb-3">
									<h3 className="px-2 py-1 text-xs font-medium tracking-wide text-muted-foreground uppercase">
										{categoryLabel(
											copy.categories,
											group.category,
											language,
											SCRIPT_KINDS,
										)}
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
						{view !== 'mine' && shown.length === 0 && (
							<p className="px-2 py-6 text-center text-sm text-muted-foreground">
								{copy.empty}
							</p>
						)}
						{view === 'mine' && (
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
				</div>
			</DialogContent>
		</Dialog>
	)
}
