import {
	IconActivity,
	IconBooks,
	IconCode,
	IconEye,
	IconFolder,
	IconKey,
	IconPlayerPause,
	IconPlayerPlay,
	IconPlugConnected,
	IconPlus,
} from '@tabler/icons-react'
import { useNavigate } from '@tanstack/react-router'

import { CommandList, CommandPalette, type PaletteCommand } from '@ui/command-palette'

import { useCan } from '#/auth'

import { adminApi } from '../api/admin-api'
import type { AdminPageKey } from '../engine/admin-pages'
import { seriesName } from '../engine/signal'
import { useAdminMutation, useResolutionOrder, useSources, useTargets } from '../hooks/use-admin'
import { useLibraryEntries, useLibraryFamilies } from '../hooks/use-library-admin'
import { adminCopy as copy, count, fill } from '../copy'
import { PAGE_ICONS, PAGE_LABELS, useAdminPages } from './admin-pages-ui'

type Command = PaletteCommand & {
	page?: AdminPageKey
	group: keyof typeof copy.palette.groups
}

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

const AdminCommands = ({ onDone }: { onDone: () => void }) => (
	<CommandList
		commands={useCommands()}
		groups={copy.palette.groups}
		placeholder={copy.palette.placeholder}
		onDone={onDone}
	/>
)

export const AdminPalette = () => (
	<CommandPalette>{(close) => <AdminCommands onDone={close} />}</CommandPalette>
)
