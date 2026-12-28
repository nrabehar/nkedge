import { useState } from 'react'

import { cn } from '$/cn'
import { PAGE_ROWS } from '$/listing'
import { useNow } from '$/use-now'
import { Button } from '@ui/button'
import { DetailDialog } from '@ui/form-dialog'
import { PageSection } from '@ui/page-layout'
import { Select } from '@ui/select'
import { Switch } from '@ui/switch'
import { TableFrame } from '@ui/table-frame'

import { aiCopy, purposeHint, purposeName } from '../copy'
import { callFailure } from '../engine/call-failure'
import { useCalls, usePurposes } from '../hooks/use-ai'

const copy = aiCopy.usage
const FIRST_CALLS = 10
const compact = new Intl.NumberFormat('en-US', { notation: 'compact', maximumFractionDigits: 1 })
const ALL = 'all'

const ago = (iso: string, now: number): string => {
	const seconds = Math.max(0, Math.round((now - Date.parse(iso)) / 1000))
	if (seconds < 60) return `${seconds}s ago`
	if (seconds < 3600) return `${Math.round(seconds / 60)}m ago`
	return `${Math.round(seconds / 3600)}h ago`
}

const cell = 'bg-background px-3 py-2'

export const UsageSection = () => {
	const now = useNow(15_000)
	const [purpose, setPurpose] = useState(ALL)
	const purposes = usePurposes()
	const calls = useCalls(purpose === ALL ? '' : purpose)
	const [onlyFailed, setOnlyFailed] = useState(false)
	const [shown, setShown] = useState(FIRST_CALLS)
	const [inspected, setInspected] = useState<string>()
	const failed = calls.data?.find((call) => call.id === inspected)
	const rows = purposes.data ?? []
	const matching = (calls.data ?? []).filter(
		(call) => !onlyFailed || (call.status !== 'ok' && call.status !== 'cancelled'),
	)

	return (
		<PageSection title={copy.title}>
			{failed && (
				<DetailDialog
					title={aiCopy.failures[callFailure(failed.error ?? failed.status)]}
					description={copy.detailsHint(
						failed.provider,
						new Date(failed.at).toLocaleString(),
					)}
					onClose={() => setInspected(undefined)}
				>
					<div className="flex flex-col gap-2">
						<p className="text-sm font-medium">{copy.raw}</p>
						<pre className="rounded-md bg-muted p-3 font-mono text-xs leading-relaxed break-words whitespace-pre-wrap">
							{failed.error ?? failed.status}
						</pre>
					</div>
				</DetailDialog>
			)}
			<p className="max-w-3xl text-sm text-muted-foreground">{copy.description}</p>
			{rows.length === 0 && purposes.isSuccess && (
				<p className="text-sm text-muted-foreground">{copy.empty}</p>
			)}
			{rows.length > 0 && (
				<TableFrame label={copy.title}>
					<table className="w-full border-separate border-spacing-0 text-sm">
						<thead className="text-left text-xs text-muted-foreground">
							<tr>
								<th scope="col" className={cn(cell, 'font-normal')}>
									{copy.purpose}
								</th>
								<th scope="col" className={cn(cell, 'font-normal')}>
									{copy.strategy}
								</th>
								<th scope="col" className={cn(cell, 'text-right font-normal')}>
									{copy.calls}
								</th>
								<th scope="col" className={cn(cell, 'text-right font-normal')}>
									{copy.failed}
								</th>
								<th scope="col" className={cn(cell, 'text-right font-normal')}>
									{copy.tokens}
								</th>
								<th scope="col" className={cn(cell, 'text-right font-normal')}>
									{copy.last}
								</th>
							</tr>
						</thead>
						<tbody className="font-data tabular-nums">
							{rows.map((row) => (
								<tr key={row.purpose} className="border-t">
									<th
										scope="row"
										className={cn(
											cell,
											'border-t text-left font-sans font-normal',
										)}
									>
										{purposeName(row.purpose)}
										<span className="block max-w-md text-xs text-pretty text-muted-foreground">
											{purposeHint(row.purpose)}
										</span>
									</th>
									<td
										className={cn(
											cell,
											'border-t font-sans text-muted-foreground',
										)}
									>
										{row.strategy.mode === 'consensus'
											? copy.strategies.consensus(row.strategy.voters)
											: copy.strategies.fastest}
									</td>
									<td className={cn(cell, 'border-t text-right')}>{row.calls}</td>
									<td
										className={cn(
											cell,
											'border-t text-right',
											row.failures > 0 && 'text-destructive',
										)}
									>
										{row.failures}
									</td>
									<td className={cn(cell, 'border-t text-right')}>
										{compact.format(row.inputTokens + row.outputTokens)}
									</td>
									<td
										className={cn(
											cell,
											'border-t text-right text-muted-foreground',
										)}
									>
										{row.lastAt ? ago(row.lastAt, now) : '—'}
									</td>
								</tr>
							))}
						</tbody>
					</table>
				</TableFrame>
			)}
			<div className="mt-2 flex flex-wrap items-center justify-between gap-3">
				<h3 className="text-sm font-medium">{copy.recent}</h3>
				<div className="flex flex-wrap items-center gap-4">
					<label className="flex items-center gap-2 text-sm text-muted-foreground">
						{copy.onlyFailed}
						<Switch
							checked={onlyFailed}
							label={copy.onlyFailed}
							onChange={setOnlyFailed}
						/>
					</label>
					<Select
						aria-label={copy.purpose}
						className="w-48"
						value={purpose}
						onValueChange={setPurpose}
					>
						<option value={ALL}>{copy.all}</option>
						{rows.map((row) => (
							<option key={row.purpose} value={row.purpose}>
								{purposeName(row.purpose)}
							</option>
						))}
					</Select>
				</div>
			</div>
			{calls.data && matching.length === 0 && (
				<p className="text-sm text-muted-foreground">
					{onlyFailed ? copy.noFailure : copy.noCalls}
				</p>
			)}
			{matching.length > 0 && (
				<ul className="flex flex-col divide-y rounded-lg border">
					{matching.slice(0, shown).map((call) => (
						<li
							key={call.id}
							className="grid grid-cols-[4.5rem_minmax(0,1fr)_auto] items-baseline gap-3 px-3 py-2 text-xs"
						>
							<span className="font-data text-muted-foreground tabular-nums">
								{ago(call.at, now)}
							</span>
							<span className="truncate">
								{purposeName(call.purpose)} · {call.provider}
								{copy.roles[call.role] && (
									<span className="ml-2 text-muted-foreground">
										{copy.roles[call.role]}
									</span>
								)}
							</span>
							{call.status === 'cancelled' ? (
								<span className="text-muted-foreground">{copy.cancelled}</span>
							) : call.status === 'ok' ? (
								<span className="font-data text-muted-foreground tabular-nums">
									{copy.latency(call.latencyMs)}
								</span>
							) : (
								<button
									type="button"
									className="rounded-sm text-destructive underline-offset-2 outline-none hover:underline focus-visible:ring-2 focus-visible:ring-ring"
									onClick={() => setInspected(call.id)}
								>
									{aiCopy.failures[callFailure(call.error ?? call.status)]}
								</button>
							)}
						</li>
					))}
				</ul>
			)}
			{matching.length > shown && (
				<Button
					variant="outline"
					size="sm"
					className="self-start"
					onClick={() => setShown((count) => count + PAGE_ROWS)}
				>
					{copy.more}
				</Button>
			)}
		</PageSection>
	)
}
