import { IconPlayerPlay } from '@tabler/icons-react'

import { cn } from '$/cn'
import { useNow } from '$/use-now'
import { Button } from '@ui/button'
import { PageLoading, PageSection } from '@ui/page-layout'
import { Switch } from '@ui/switch'

import { fundamentalsApi, type MacroSource } from '../api/fundamentals-api'
import { fundamentalsCopy } from '../copy'
import { ageLabel } from '../engine/bias-format'
import { useFundamentalsMutation, useSources } from '../hooks/use-fundamentals'

const copy = fundamentalsCopy.sources

const SourceRow = ({ source, now }: { source: MacroSource; now: number }) => {
	const toggle = useFundamentalsMutation((enabled: boolean) =>
		fundamentalsApi.updateSource(source.id, { enabled }),
	)
	const run = useFundamentalsMutation(() => fundamentalsApi.runSource(source.id), copy.ran)
	const failures = source.health?.failures ?? 0
	const lastSuccess = source.health?.lastSuccessAt ?? null
	return (
		<li className="grid grid-cols-[0.5rem_minmax(0,1fr)_auto_auto] items-center gap-3 bg-background px-3 py-2">
			<span
				aria-hidden
				className={cn(
					'size-1.5 rounded-full',
					!source.enabled && 'bg-muted-foreground/40',
					source.enabled && failures === 0 && 'bg-up',
					source.enabled && failures > 0 && 'bg-warning',
				)}
			/>
			<div className="flex min-w-0 flex-col">
				<span className="truncate text-sm">{source.name}</span>
				<span className="truncate font-data text-[11px] text-muted-foreground">
					{source.connector} · {source.seriesCount} {copy.series} · {copy.lastSuccess}{' '}
					{lastSuccess ? ageLabel(lastSuccess, now) : copy.never}
					{failures > 0 && ` · ${failures} ${copy.failures}`}
				</span>
				{source.health?.lastError && failures > 0 && (
					<span className="truncate text-[11px] text-warning">
						{source.health.lastError}
					</span>
				)}
			</div>
			<Button
				variant="ghost"
				size="sm"
				disabled={!source.enabled || run.isPending}
				onClick={() => run.mutate(undefined)}
			>
				<IconPlayerPlay />
				{copy.run}
			</Button>
			<Switch
				checked={source.enabled}
				label={`${copy.enabled}: ${source.name}`}
				disabled={toggle.isPending}
				onChange={(enabled) => toggle.mutate(enabled)}
			/>
		</li>
	)
}

export const SourcesSection = () => {
	const sources = useSources()
	const now = useNow(30_000)
	return (
		<PageSection title={copy.title}>
			<p className="max-w-3xl text-sm text-muted-foreground">{copy.description}</p>
			{sources.isPending && <PageLoading />}
			{sources.data && (
				<ul className="grid gap-px overflow-hidden rounded-lg border bg-border lg:grid-cols-2">
					{sources.data.map((source) => (
						<SourceRow key={source.id} source={source} now={now} />
					))}
				</ul>
			)}
		</PageSection>
	)
}
