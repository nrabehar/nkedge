import { IconPlus } from '@tabler/icons-react'
import { Link } from '@tanstack/react-router'

import { useCan } from '#/auth'
import { Button } from '@ui/button'
import { ProviderLogo } from '@ui/provider-logo'
import { Status } from '@ui/status'

import type { AdminSource } from '../api/admin-api'
import { formatBytes, sizeOf } from '../engine/storage'
import {
	useAdminInstruments,
	useProviders,
	useResolutionOrder,
	useSources,
	useTargets,
} from '../hooks/use-admin'
import { adminCopy as copy, count, fill } from '../copy'
import { PageHeader, PageLoading, PageNotice } from '@ui/page-layout'
import { SeriesInspector } from './series-inspector'
import { InstrumentLine } from './instrument-line'

const AddSource = () => (
	<Button asChild>
		<Link to="/admin/sources/new">
			<IconPlus aria-hidden="true" />
			{copy.sources.add}
		</Link>
	</Button>
)

const SHOWN = 6

const SourcePanel = ({ source }: { source: AdminSource }) => {
	const providers = useProviders()
	const targets = useTargets()
	const instruments = useAdminInstruments()
	const order = useResolutionOrder()
	const provider = providers.data?.find((item) => item.type === source.provider)
	const label = provider?.label ?? source.provider
	const own = (targets.data ?? []).filter((item) => item.source === source.name)
	const followed = (instruments.data ?? [])
		.filter((item) => item.source === source.name)
		.toSorted((a, b) => a.symbol.localeCompare(b.symbol))
	const link = { to: '/admin/sources/$sourceId', params: { sourceId: source.id } } as const
	const facts = [
		label === source.name ? undefined : label,
		count(followed.length, copy.sources.instrument.one, copy.sources.instrument.many),
		fill(copy.system.stored, { bytes: formatBytes(sizeOf(own).bytes) }),
	].filter((fact) => fact !== undefined)

	return (
		<li className="overflow-hidden rounded-xl border bg-card">
			<header className="flex flex-wrap items-center gap-x-4 gap-y-3 px-5 py-5">
				<ProviderLogo label={label} logo={provider?.logo} className="size-11 text-base" />
				<div className="mr-auto flex min-w-0 flex-col gap-0.5">
					<h2 className="text-lg font-semibold">{source.name}</h2>
					<p className="text-sm text-muted-foreground">{facts.join(' · ')}</p>
				</div>
				{!source.enabled && <Status level="off">{copy.sources.paused}</Status>}
				<Button asChild variant="outline">
					<Link {...link}>{copy.sources.manage}</Link>
				</Button>
			</header>
			{instruments.isSuccess && followed.length === 0 && (
				<p className="border-t px-5 py-5 text-muted-foreground">{copy.sources.none}</p>
			)}
			{followed.length > 0 && (
				<ul className="divide-y border-t">
					{followed.slice(0, SHOWN).map((instrument) => (
						<InstrumentLine
							key={instrument.id}
							instrument={instrument}
							series={own
								.filter((item) => item.instrumentId === instrument.id)
								.toSorted((a, b) => order(a) - order(b))}
						/>
					))}
				</ul>
			)}
			{followed.length > SHOWN && (
				<Link
					{...link}
					className="block border-t px-5 py-3.5 text-sm text-muted-foreground outline-none hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-inset"
				>
					{fill(copy.sources.all, { count: followed.length })}
				</Link>
			)}
		</li>
	)
}

export const SourcesPage = ({ selected }: { selected: string | undefined }) => {
	const canAdd = useCan('manage_sources')
	const sources = useSources()
	const list = (sources.data ?? []).toSorted((a, b) => a.name.localeCompare(b.name))

	return (
		<>
			<PageHeader
				title={copy.sources.title}
				description={copy.sources.description}
				actions={canAdd && list.length > 0 && <AddSource />}
			/>
			{sources.isPending && <PageLoading />}
			{sources.data?.length === 0 && (
				<PageNotice title={copy.sources.emptyTitle} action={canAdd && <AddSource />}>
					{copy.sources.empty}
				</PageNotice>
			)}
			{list.length > 0 && (
				<ul className="flex flex-col gap-5">
					{list.map((source) => (
						<SourcePanel key={source.id} source={source} />
					))}
				</ul>
			)}
			<SeriesInspector selected={selected} />
		</>
	)
}
