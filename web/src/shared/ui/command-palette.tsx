import { IconCornerDownLeft, IconSearch } from '@tabler/icons-react'
import { useEffect, useRef, useState } from 'react'
import type { KeyboardEvent, ReactNode } from 'react'

import { commonCopy, paletteCopy as copy } from '@/shared/copy'
import { cn } from '$/cn'
import { rankCommands } from '$/rank-commands'

import { Dialog, DialogContent, DialogDescription, DialogTitle } from './dialog'

export type PaletteCommand = {
	id: string
	group: string
	label: string
	keywords?: string
	icon: ReactNode
	run: () => void
}

const LIMIT = 60

const isMac = () => /mac|iphone|ipad/i.test(navigator.userAgent)

const moveFocus = (list: HTMLElement | null, from: Element, step: number | 'first' | 'last') => {
	const items = [...(list?.querySelectorAll<HTMLButtonElement>('[data-command]') ?? [])]
	if (items.length === 0) return
	const index = items.findIndex((item) => item === from)
	const next =
		step === 'first'
			? 0
			: step === 'last'
				? items.length - 1
				: Math.min(items.length - 1, Math.max(0, index + step))
	items[next]?.focus()
}

type ListProps = {
	commands: readonly PaletteCommand[]
	groups: Readonly<Record<string, string>>
	placeholder: string
	onDone: () => void
}

export const CommandList = ({ commands, groups, placeholder, onDone }: ListProps) => {
	const [query, setQuery] = useState('')
	const input = useRef<HTMLInputElement>(null)
	const list = useRef<HTMLDivElement>(null)
	const ranked = rankCommands(commands, query)
	const shown = ranked.slice(0, LIMIT)
	const grouped = query.trim() === ''

	useEffect(() => input.current?.focus(), [])

	const run = (command: PaletteCommand | undefined) => {
		if (!command) return
		onDone()
		command.run()
	}

	const onInputKey = (event: KeyboardEvent<HTMLInputElement>) => {
		if (event.key === 'ArrowDown') {
			event.preventDefault()
			moveFocus(list.current, event.currentTarget, 'first')
		}
		if (event.key === 'Enter') {
			event.preventDefault()
			run(shown[0])
		}
	}

	const onItemKey = (event: KeyboardEvent<HTMLButtonElement>) => {
		const keys: Record<string, number | 'first' | 'last'> = {
			ArrowDown: 1,
			ArrowUp: -1,
			Home: 'first',
			End: 'last',
		}
		const step = keys[event.key]
		if (step !== undefined) {
			event.preventDefault()
			if (
				event.key === 'ArrowUp' &&
				event.currentTarget === list.current?.querySelector('[data-command]')
			) {
				input.current?.focus()
				return
			}
			moveFocus(list.current, event.currentTarget, step)
			return
		}
		if (event.key.length === 1 && !event.metaKey && !event.ctrlKey && !event.altKey) {
			input.current?.focus()
		}
	}

	const item = (command: PaletteCommand, first: boolean) => (
		<li key={command.id}>
			<button
				type="button"
				data-command
				onClick={() => run(command)}
				onKeyDown={onItemKey}
				className={cn(
					'group flex w-full items-center gap-3 rounded-md px-3 py-2 text-left text-sm outline-none hover:bg-muted focus-visible:bg-secondary focus-visible:ring-1 focus-visible:ring-up/60 [&_svg]:size-4 [&_svg]:shrink-0 [&_svg]:text-muted-foreground',
					first && 'bg-muted/60 group-has-[[data-command]:focus]/list:bg-transparent',
				)}
			>
				{command.icon}
				<span className="truncate">{command.label}</span>
				{first && (
					<IconCornerDownLeft
						aria-hidden="true"
						className="ml-auto group-focus-visible:hidden"
					/>
				)}
			</button>
		</li>
	)

	return (
		<>
			<DialogTitle className="sr-only">{copy.title}</DialogTitle>
			<DialogDescription className="sr-only">{copy.hint}</DialogDescription>
			<label className="flex items-center gap-3 border-b pr-12 pl-4">
				<IconSearch aria-hidden="true" className="size-4 shrink-0 text-muted-foreground" />
				<span className="sr-only">{copy.title}</span>
				<input
					ref={input}
					value={query}
					onChange={(event) => setQuery(event.target.value)}
					onKeyDown={onInputKey}
					placeholder={placeholder}
					autoComplete="off"
					spellCheck={false}
					className="h-14 w-full bg-transparent text-base outline-none placeholder:text-muted-foreground"
				/>
			</label>
			<output aria-live="polite" className="sr-only">
				{shown.length === 0 ? copy.empty(query) : copy.results(ranked.length)}
			</output>
			<div ref={list} className="group/list max-h-[min(60dvh,28rem)] overflow-y-auto p-2">
				{shown.length === 0 && (
					<p className="px-3 py-8 text-center text-sm text-muted-foreground">
						{copy.empty(query)}
					</p>
				)}
				{grouped
					? Object.entries(groups).map(([group, label]) => {
							const items = shown.filter((command) => command.group === group)
							if (items.length === 0) return null
							return (
								<section
									key={group}
									aria-labelledby={`palette-${group}`}
									className="pb-2"
								>
									<h3
										id={`palette-${group}`}
										className="px-3 pt-2 pb-1 text-xs text-muted-foreground"
									>
										{label}
									</h3>
									<ul>
										{items.map((command) =>
											item(command, command === shown[0]),
										)}
									</ul>
								</section>
							)
						})
					: shown.length > 0 && (
							<ul>{shown.map((command, index) => item(command, index === 0))}</ul>
						)}
			</div>
			<p
				aria-hidden="true"
				className="hidden border-t px-4 py-2 font-mono text-[0.65rem] tracking-wide text-muted-foreground sm:block"
			>
				{copy.hint}
			</p>
		</>
	)
}

type PaletteProps = {
	compact?: boolean
	children: (close: () => void) => ReactNode
}

export const CommandPalette = ({ compact = false, children }: PaletteProps) => {
	const [open, setOpen] = useState(false)
	const keys = isMac() ? '⌘K' : 'Ctrl K'

	useEffect(() => {
		const onKey = (event: globalThis.KeyboardEvent) => {
			if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === 'k') {
				event.preventDefault()
				setOpen((value) => !value)
			}
		}
		window.addEventListener('keydown', onKey)
		return () => window.removeEventListener('keydown', onKey)
	}, [])

	return (
		<Dialog open={open} onOpenChange={setOpen}>
			<button
				type="button"
				onClick={() => setOpen(true)}
				aria-label={compact ? copy.title : undefined}
				title={compact ? `${copy.title} (${keys})` : undefined}
				aria-keyshortcuts="Control+K Meta+K"
				className={cn(
					'flex h-9 shrink-0 items-center gap-2 rounded-lg text-sm text-muted-foreground transition-colors outline-none hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring',
					compact
						? 'w-9 justify-center hover:bg-accent'
						: 'w-full border bg-background px-3 hover:border-foreground/30',
				)}
			>
				<IconSearch aria-hidden="true" className="size-4 shrink-0" />
				{!compact && (
					<>
						<span className="truncate">{copy.trigger}</span>
						<kbd className="ml-auto shrink-0 rounded border whitespace-nowrap bg-muted px-1.5 py-0.5 font-mono text-[0.65rem] text-muted-foreground">
							{keys}
						</kbd>
					</>
				)}
			</button>
			<DialogContent
				closeLabel={commonCopy.close}
				className="top-[12dvh] w-[min(40rem,calc(100vw-1.5rem))] translate-y-0 gap-0 p-0"
			>
				{open && children(() => setOpen(false))}
			</DialogContent>
		</Dialog>
	)
}
