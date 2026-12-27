import { NkSearch } from '@/shared/icons'
import { useId, useMemo, useRef, useState } from 'react'

import { cn } from '$/cn'
import { InstrumentIcon } from '@ui/instrument-icon'
import { Dialog, DialogContent, DialogDescription, DialogTitle } from '@ui/dialog'
import { Listbox, ListboxOption } from '@ui/listbox'

import type { Instrument } from '../api/chart-api'
import { parseCommand, splitWords } from '../engine/command-query'
import { compileCached } from '../engine/compile-cache'
import { infoOf } from '../engine/resolutions'
import { useDebounced } from '$/use-debounced'
import { useInstrumentSearch } from '../hooks/use-instruments'
import { useCatalog } from '../library/catalog'
import { workbenchCopy } from '../copy'
import { useChartSettings } from '../state/chart-settings-store'

export type CommandAction = { id: string; label: string; hint?: string; run: () => void }

type CommandBarProps = {
	open: boolean
	initial: string
	onOpenChange: (open: boolean) => void
	onInstrument: (instrument: Instrument) => void
	onInterval: (code: string) => void
	onIndicators: (ids: readonly string[]) => void
	actions: readonly CommandAction[]
}

type Item = {
	key: string
	group: string
	label: string
	detail?: string | undefined
	icon?: React.ReactNode
	run: () => void
}

const Kbd = ({ children }: { children: React.ReactNode }) => (
	<kbd className="rounded-[3px] border bg-muted px-1 font-data text-[10px] text-muted-foreground">
		{children}
	</kbd>
)

export const CommandBar = ({
	open,
	initial,
	onOpenChange,
	onInstrument,
	onInterval,
	onIndicators,
	actions,
}: CommandBarProps) => {
	const copy = workbenchCopy.command
	const [query, setQuery] = useState(initial)
	const [active, setActive] = useState(0)
	const field = useRef<HTMLInputElement>(null)
	const listId = useId()
	const parsed = useMemo(() => parseCommand(query), [query])
	const catalog = useCatalog()
	const indicators = useMemo(
		() => catalog.scripts.filter((script) => !compileCached(script.source).tool),
		[catalog],
	)
	const { picked, rest } = useMemo(
		() => splitWords(parsed.words, indicators),
		[parsed.words, indicators],
	)
	const symbolQuery = useDebounced(rest.join(' '), 150)
	const results = useChartSettings().interface.commandResults
	const search = useInstrumentSearch(symbolQuery)
	const symbols = symbolQuery === '' ? [] : (search.data ?? []).slice(0, results)
	const interval = parsed.interval ? infoOf(parsed.interval) : undefined
	const unmatched =
		symbolQuery !== '' &&
		symbolQuery === rest.join(' ') &&
		!search.isFetching &&
		symbols.length === 0
	const needle = query.trim().toLowerCase()

	const close = () => {
		onOpenChange(false)
		setQuery('')
		setActive(0)
	}

	const items: Item[] = []
	const target = symbols[0]
	const parts = [
		rest.length > 0 ? target?.symbol : undefined,
		interval?.label,
		...picked.map((script) => script.name),
	].filter((part): part is string => part !== undefined)
	if (parts.length > 1) {
		items.push({
			key: 'all',
			group: copy.groups.apply,
			label: parts.join('  ·  '),
			run: () => {
				if (rest.length > 0 && target) onInstrument(target)
				if (parsed.interval) onInterval(parsed.interval)
				if (picked.length > 0) onIndicators(picked.map((script) => script.id))
			},
		})
	}
	for (const instrument of symbols) {
		items.push({
			key: `symbol:${instrument.id}`,
			group: copy.groups.symbols,
			label: instrument.symbol,
			detail: [instrument.name, instrument.source].filter(Boolean).join(' · '),
			icon: <InstrumentIcon instrument={instrument} className="size-5" />,
			run: () => onInstrument(instrument),
		})
	}
	if (interval && parsed.interval) {
		const code = parsed.interval
		items.push({
			key: `interval:${code}`,
			group: copy.groups.intervals,
			label: interval.label,
			detail: copy.switchTo,
			run: () => onInterval(code),
		})
	}
	for (const script of picked) {
		items.push({
			key: `indicator:${script.id}`,
			group: copy.groups.indicators,
			label: script.name,
			detail: copy.addIndicator,
			run: () => onIndicators([script.id]),
		})
	}
	const shownActions =
		needle === ''
			? actions.slice(0, results)
			: actions
					.filter((action) => action.label.toLowerCase().includes(needle))
					.slice(0, results)
	for (const action of shownActions) {
		items.push({
			key: `action:${action.id}`,
			group: copy.groups.actions,
			label: action.label,
			detail: action.hint,
			run: action.run,
		})
	}

	const current = Math.min(active, Math.max(items.length - 1, 0))
	const pick = (item: Item | undefined) => {
		if (!item) return
		close()
		item.run()
	}

	const onKeyDown = (event: React.KeyboardEvent<HTMLInputElement>) => {
		const moves: Record<string, number> = { ArrowDown: 1, ArrowUp: -1 }
		const move = moves[event.key]
		if (move !== undefined && items.length > 0) {
			event.preventDefault()
			setActive((current + move + items.length) % items.length)
		} else if (event.key === 'Enter') {
			event.preventDefault()
			pick(items[current])
		}
	}

	let lastGroup = ''
	return (
		<Dialog open={open} onOpenChange={(next) => (next ? onOpenChange(true) : close())}>
			<DialogContent
				closeLabel={copy.close}
				onOpenAutoFocus={(event) => {
					event.preventDefault()
					field.current?.focus()
					field.current?.setSelectionRange(query.length, query.length)
				}}
				className="top-[12vh] w-[min(40rem,calc(100vw-2rem))] translate-y-0 gap-0 rounded-lg p-0 [&>button:last-child]:hidden"
			>
				<DialogTitle className="sr-only">{copy.title}</DialogTitle>
				<DialogDescription className="sr-only">{copy.description}</DialogDescription>
				<div className="flex items-center gap-3 border-b px-4">
					<NkSearch aria-hidden className="size-4 shrink-0 text-muted-foreground" />
					<input
						ref={field}
						role="combobox"
						aria-expanded={items.length > 0}
						aria-controls={listId}
						aria-activedescendant={
							items[current] ? `${listId}-${String(current)}` : undefined
						}
						aria-label={copy.title}
						value={query}
						onChange={(event) => {
							setQuery(event.target.value)
							setActive(0)
						}}
						onKeyDown={onKeyDown}
						placeholder={copy.placeholder}
						className="h-14 min-w-0 flex-1 bg-transparent text-base outline-none placeholder:text-muted-foreground/70"
					/>
					<Kbd>Esc</Kbd>
				</div>
				<Listbox
					id={listId}
					aria-label={copy.results}
					className="max-h-[52vh] overflow-y-auto p-1.5"
				>
					{items.map((item, index) => {
						const heading = item.group !== lastGroup ? item.group : undefined
						lastGroup = item.group
						return (
							<div key={item.key} role="presentation">
								{heading && (
									<p
										role="presentation"
										className="px-2.5 pt-2.5 pb-1 text-[11px] font-medium text-muted-foreground [font-stretch:112.5%]"
									>
										{heading}
									</p>
								)}
								<ListboxOption
									id={`${listId}-${String(index)}`}
									selected={index === current}
									onPointerMove={() => setActive(index)}
									onClick={() => pick(item)}
									className={cn(
										'flex cursor-pointer items-center gap-3 rounded-[4px] px-2.5 py-2 text-sm',
										index === current && 'bg-accent text-accent-foreground',
									)}
								>
									{item.icon}
									<span
										className={cn(
											'truncate font-medium',
											item.key === 'all' && 'font-data text-ring',
										)}
									>
										{item.label}
									</span>
									{item.detail && (
										<span className="truncate text-xs text-muted-foreground">
											{item.detail}
										</span>
									)}
									{index === current && (
										<span className="ml-auto shrink-0">
											<Kbd>↵</Kbd>
										</span>
									)}
								</ListboxOption>
							</div>
						)
					})}
					{items.length === 0 && (
						<div
							role="presentation"
							className="px-3 py-8 text-center text-sm text-muted-foreground"
						>
							{copy.empty}
						</div>
					)}
				</Listbox>
				<p aria-live="polite" className="border-t px-4 py-2 text-xs text-muted-foreground">
					{unmatched ? copy.noSymbol(symbolQuery) : copy.tip}
				</p>
			</DialogContent>
		</Dialog>
	)
}
