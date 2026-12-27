import {
	IconActivity,
	IconBooks,
	IconCode,
	IconCornerDownLeft,
	IconEye,
	IconFolder,
	IconKey,
	IconPlayerPause,
	IconPlayerPlay,
	IconPlugConnected,
	IconPlus,
	IconSearch,
} from '@tabler/icons-react'
import { useNavigate } from '@tanstack/react-router'
import { useEffect, useRef, useState } from 'react'
import type { KeyboardEvent, ReactNode } from 'react'

import { cn } from '$/cn'
import { Dialog, DialogContent, DialogDescription, DialogTitle } from '@ui/dialog'

import { useCan } from '#/auth'

import { adminApi } from '../api/admin-api'
import type { AdminPageKey } from '../engine/admin-pages'
import { rankCommands } from '../engine/commands'
import { seriesName } from '../engine/signal'
import { useAdminMutation, useResolutionOrder, useSources, useTargets } from '../hooks/use-admin'
import { useLibraryEntries, useLibraryFamilies } from '../hooks/use-library-admin'
import { adminCopy as copy, count, fill } from '../copy'
import { PAGE_ICONS, PAGE_LABELS, useAdminPages } from './admin-pages-ui'

type Group = keyof typeof copy.palette.groups

type Command = {
	id: string
	page?: AdminPageKey
	group: Group
	label: string
	keywords?: string
	icon: ReactNode
	run: () => void
}

const GROUPS: readonly Group[] = ['go', 'series', 'sources', 'scripts']
const LIMIT = 60

const isMac = () => /mac|iphone|ipad/i.test(navigator.userAgent)

const LISTED: ReadonlySet<string> = new Set(['monitor', 'sources', 'secrets', 'library'])

const useCommands = (): Command[] => {
	const navigate = useNavigate()
	const targets = useTargets()
	const sources = useSources()
	const families = useLibraryFamilies()
	const entries = useLibraryEntries()
	const order = useResolutionOrder()
	const setEnabled = useAdminMutation(
		(args: { id: string; enabled: boolean }) =>
			adminApi.updateTarget(args.id, { enabled: args.enabled }),
		{ success: () => copy.common.updated },
	)

	const pages = useAdminPages()
	const allowed = new Set(pages.map((page) => page.key))
	const canCreateSource = useCan('manage_sources')
	const otherPages = pages
		.filter((page) => !LISTED.has(page.key))
		.map((page): Command => {
			const Icon = PAGE_ICONS[page.key]
			return {
				id: `go:${page.key}`,
				group: 'go',
				label: PAGE_LABELS[page.key],
				keywords: page.section,
				icon: <Icon />,
				run: () => void navigate({ to: page.to }),
			}
		})

	const go: Command[] = [
		{
			id: 'go:monitor',
			page: 'monitor',
			group: 'go',
			label: copy.palette.goMonitor,
			keywords: 'collection series health lag',
			icon: <IconActivity />,
			run: () => void navigate({ to: '/admin' }),
		},
		{
			id: 'go:sources',
			page: 'sources',
			group: 'go',
			label: copy.palette.goSources,
			keywords: 'providers instruments',
			icon: <IconPlugConnected />,
			run: () => void navigate({ to: '/admin/sources' }),
		},
		{
			id: 'go:new-source',
			group: 'go',
			label: copy.palette.goNewSource,
			keywords: 'create provider connect',
			icon: <IconPlus />,
			run: () => void navigate({ to: '/admin/sources/new' }),
		},
		{
			id: 'go:secrets',
			page: 'secrets',
			group: 'go',
			label: copy.palette.goSecrets,
			keywords: 'vault keys credentials passwords',
			icon: <IconKey />,
			run: () => void navigate({ to: '/admin/secrets' }),
		},
		{
			id: 'go:library',
			page: 'library',
			group: 'go',
			label: copy.palette.goLibrary,
			keywords: 'scripts families indicators tools',
			icon: <IconBooks />,
			run: () => void navigate({ to: '/admin/library' }),
		},
		...otherPages,
		...(families.data ?? []).map((family): Command => ({
			id: `go:family:${family.id}`,
			group: 'go',
			label: family.name,
			keywords: `${family.slug} ${count(family.entryCount, copy.library.script.one, copy.library.script.many)}`,
			icon: <IconFolder />,
			run: () =>
				void navigate({ to: '/admin/library/$family', params: { family: family.slug } }),
		})),
	]

	const series = (targets.data ?? [])
		.toSorted((a, b) => a.symbol.localeCompare(b.symbol) || order(a) - order(b))
		.flatMap((target): Command[] => [
			{
				id: `series:inspect:${target.id}`,
				group: 'series',
				label: fill(copy.palette.inspect, { series: seriesName(target) }),
				keywords: `${target.source} ${copy.monitor.states[target.state]}`,
				icon: <IconEye />,
				run: () => void navigate({ to: '/admin', search: { series: target.id } }),
			},
			{
				id: `series:toggle:${target.id}`,
				group: 'series',
				label: fill(target.enabled ? copy.palette.pause : copy.palette.resume, {
					series: seriesName(target),
				}),
				keywords: target.source,
				icon: target.enabled ? <IconPlayerPause /> : <IconPlayerPlay />,
				run: () => setEnabled.mutate({ id: target.id, enabled: !target.enabled }),
			},
		])

	const sourceCommands = (sources.data ?? []).map((source): Command => ({
		id: `source:${source.id}`,
		group: 'sources',
		label: source.name,
		keywords: source.provider,
		icon: <IconPlugConnected />,
		run: () =>
			void navigate({ to: '/admin/sources/$sourceId', params: { sourceId: source.id } }),
	}))

	const familyName = new Map((families.data ?? []).map((family) => [family.slug, family.name]))
	const scripts: Command[] = [
		...(entries.data ?? []).map((entry): Command => ({
			id: `script:${entry.id}`,
			group: 'scripts',
			label: fill(copy.palette.editScript, { script: entry.name }),
			keywords: `${entry.slug} ${familyName.get(entry.family) ?? entry.family} ${entry.category}`,
			icon: <IconCode />,
			run: () =>
				void navigate({
					to: '/admin/library/$family/scripts/$script',
					params: { family: entry.family, script: entry.slug },
				}),
		})),
		...(families.data ?? []).map((family): Command => ({
			id: `script:new:${family.id}`,
			group: 'scripts',
			label: fill(copy.palette.newScript, { family: family.name }),
			keywords: 'create add',
			icon: <IconPlus />,
			run: () =>
				void navigate({
					to: '/admin/library/$family/new',
					params: { family: family.slug },
					search: { category: undefined },
				}),
		})),
	]

	const visibleGo = go.filter((command) => {
		if (command.id === 'go:new-source') return canCreateSource
		return !command.page || allowed.has(command.page)
	})

	return [...visibleGo, ...series, ...sourceCommands, ...scripts]
}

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

const Palette = ({ onDone }: { onDone: () => void }) => {
	const [query, setQuery] = useState('')
	const input = useRef<HTMLInputElement>(null)
	const list = useRef<HTMLDivElement>(null)
	const commands = useCommands()
	const ranked = rankCommands(commands, query)
	const shown = ranked.slice(0, LIMIT)
	const grouped = query.trim() === ''

	const run = (command: Command | undefined) => {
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

	const item = (command: Command, first: boolean) => (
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
			<DialogTitle className="sr-only">{copy.palette.title}</DialogTitle>
			<DialogDescription className="sr-only">{copy.palette.hint}</DialogDescription>
			<label className="flex items-center gap-3 border-b pr-12 pl-4">
				<IconSearch aria-hidden="true" className="size-4 shrink-0 text-muted-foreground" />
				<span className="sr-only">{copy.palette.title}</span>
				<input
					ref={input}
					value={query}
					onChange={(event) => setQuery(event.target.value)}
					onKeyDown={onInputKey}
					placeholder={copy.palette.placeholder}
					autoComplete="off"
					spellCheck={false}
					className="h-14 w-full bg-transparent text-base outline-none placeholder:text-muted-foreground"
				/>
			</label>
			<output aria-live="polite" className="sr-only">
				{shown.length === 0
					? fill(copy.palette.empty, { query })
					: fill(
							ranked.length === 1
								? copy.palette.results.one
								: copy.palette.results.many,
							{
								count: ranked.length,
							},
						)}
			</output>
			<div ref={list} className="group/list max-h-[min(60dvh,28rem)] overflow-y-auto p-2">
				{shown.length === 0 && (
					<p className="px-3 py-8 text-center text-sm text-muted-foreground">
						{fill(copy.palette.empty, { query })}
					</p>
				)}
				{grouped
					? GROUPS.map((group) => {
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
										{copy.palette.groups[group]}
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
				{copy.palette.hint}
			</p>
		</>
	)
}

export const CommandPalette = () => {
	const [open, setOpen] = useState(false)
	const mac = isMac()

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
				aria-keyshortcuts="Control+K Meta+K"
				className="flex h-9 w-full shrink-0 items-center gap-2 rounded-lg border bg-background px-3 text-sm text-muted-foreground transition-colors outline-none hover:border-foreground/30 hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring"
			>
				<IconSearch aria-hidden="true" className="size-4 shrink-0" />
				<span className="truncate">{copy.palette.trigger}</span>
				<kbd className="ml-auto shrink-0 rounded border whitespace-nowrap bg-muted px-1.5 py-0.5 font-mono text-[0.65rem] text-muted-foreground">
					{mac ? '⌘K' : 'Ctrl K'}
				</kbd>
			</button>
			<DialogContent
				closeLabel={copy.common.close}
				className="top-[12dvh] w-[min(40rem,calc(100vw-1.5rem))] translate-y-0 gap-0 p-0"
			>
				{open && <Palette onDone={() => setOpen(false)} />}
			</DialogContent>
		</Dialog>
	)
}
