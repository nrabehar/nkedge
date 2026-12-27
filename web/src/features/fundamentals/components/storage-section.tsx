import { useState } from 'react'

import { cn } from '$/cn'
import { useNow } from '$/use-now'
import { Button } from '@ui/button'
import { Input } from '@ui/input'
import { PageLoading, PageSection } from '@ui/page-layout'
import { Segmented } from '@ui/segmented'

import {
	fundamentalsApi,
	STORED_TABLES,
	type MacroSettings,
	type PruneResult,
	type TableStorage,
} from '../api/fundamentals-api'
import { fundamentalsCopy } from '../copy'
import {
	BODY_RULE,
	cutoffDate,
	RETENTION_RULES,
	retentionBody,
	retentionChanges,
	retentionDraftOf,
	retentionInvalid,
	type RetentionDraft,
	type RetentionRule,
} from '../engine/retention-draft'
import { formatBytes, prunedRows } from '../engine/storage-format'
import { useFundamentalsMutation, useMacroSettings, useStorage } from '../hooks/use-fundamentals'
import { DataState } from './data-state'

const copy = fundamentalsCopy.storage

const byTable = (left: TableStorage, right: TableStorage): number =>
	STORED_TABLES.indexOf(left.table) - STORED_TABLES.indexOf(right.table)
type KeepMode = 'forever' | 'limit'

const day = (value: Date | string): string =>
	new Date(value).toLocaleDateString(undefined, {
		day: '2-digit',
		month: 'short',
		year: 'numeric',
	})

type RetentionControlProps = {
	rule: RetentionRule
	draft: RetentionDraft
	label: string
	now: number
	onChange: (value: string) => void
}

const RetentionControl = ({ rule, draft, label, now, onChange }: RetentionControlProps) => {
	const value = draft[rule.field]
	const [lastLimit, setLastLimit] = useState(
		value === '' ? String(Math.max(rule.min, 730)) : value,
	)
	const mode: KeepMode = value === '' ? 'forever' : 'limit'
	const invalid = retentionInvalid(draft, rule)
	const cutoff = cutoffDate(value, now)
	const hintId = `${rule.field}-hint`
	return (
		<div className="flex min-w-56 flex-col gap-1.5">
			<div className="flex items-center gap-2">
				{rule.optional && (
					<Segmented<KeepMode>
						label={`${copy.keep} ${label}`}
						value={mode}
						options={[
							{ value: 'forever', label: copy.forever },
							{ value: 'limit', label: copy.days },
						]}
						onChange={(next) => onChange(next === 'forever' ? '' : lastLimit)}
					/>
				)}
				{mode === 'limit' && (
					<Input
						type="number"
						inputMode="numeric"
						aria-label={`${copy.keep} ${label} (${copy.days})`}
						aria-invalid={invalid}
						aria-describedby={hintId}
						min={rule.min}
						max={rule.max}
						step={1}
						value={value}
						className="w-24 text-right font-data"
						onChange={(event) => {
							setLastLimit(event.target.value)
							onChange(event.target.value)
						}}
					/>
				)}
			</div>
			<p
				id={hintId}
				className={cn(
					'text-[11px] leading-snug',
					invalid ? 'text-destructive' : 'text-muted-foreground',
				)}
			>
				{invalid || mode === 'forever'
					? copy.minimum(rule.min, copy.reasons[rule.reason])
					: cutoff &&
						(rule === BODY_RULE
							? copy.bodyCutoff(day(cutoff))
							: copy.cutoff(day(cutoff)))}
			</p>
		</div>
	)
}

const TableRow = ({
	table,
	draft,
	now,
	onChange,
}: {
	table: TableStorage
	draft: RetentionDraft
	now: number
	onChange: (rule: RetentionRule, value: string) => void
}) => {
	const name = fundamentalsCopy.tables[table.table]
	const rule = RETENTION_RULES[table.table]
	return (
		<tr className="align-top">
			<th scope="row" className="px-3 py-3 text-left font-normal">
				<span className="block text-sm">{name.name}</span>
				<span className="block max-w-72 text-xs text-muted-foreground">{name.detail}</span>
			</th>
			<td className="px-3 py-3 text-right font-data tabular-nums">
				{table.rows.toLocaleString('en-US')}
			</td>
			<td className="px-3 py-3 text-right font-data tabular-nums">
				{formatBytes(table.bytes)}
			</td>
			<td className="px-3 py-3 font-data text-xs whitespace-nowrap text-muted-foreground tabular-nums">
				{table.oldest && table.newest ? `${day(table.oldest)} → ${day(table.newest)}` : '—'}
			</td>
			<td className="px-3 py-3">
				{rule ? (
					<RetentionControl
						rule={rule}
						draft={draft}
						label={name.name}
						now={now}
						onChange={(value) => onChange(rule, value)}
					/>
				) : (
					<span className="text-xs text-muted-foreground">
						{table.table === 'biasSnapshots'
							? copy.managedByBias
							: copy.followsDocuments}
					</span>
				)}
			</td>
		</tr>
	)
}

const PruneOutcome = ({ result }: { result: PruneResult }) => (
	<output className="text-sm text-muted-foreground" aria-live="polite">
		{copy.pruned(prunedRows(result))}
		{result.documentBodies > 0 && ` ${copy.bodiesCleared(result.documentBodies)}`}
	</output>
)

const StorageForm = ({ settings, tables }: { settings: MacroSettings; tables: TableStorage[] }) => {
	const now = useNow(60_000)
	const saved = retentionDraftOf(settings)
	const [draft, setDraft] = useState<RetentionDraft>(saved)
	const save = useFundamentalsMutation(fundamentalsApi.saveMacroSettings, copy.saved)
	const prune = useFundamentalsMutation(fundamentalsApi.prune)
	const body = retentionBody(saved, draft)
	const changes = retentionChanges(saved, draft)
	const change = (rule: RetentionRule, value: string) =>
		setDraft((current) => ({ ...current, [rule.field]: value }))
	const total = tables.reduce((sum, table) => sum + table.bytes, 0)

	return (
		<form
			noValidate
			className="flex flex-col gap-4"
			onSubmit={(event) => {
				event.preventDefault()
				if (body) save.mutate(body)
			}}
		>
			<p className="text-sm">{copy.total(formatBytes(total))}</p>
			<div className="overflow-x-auto rounded-lg border">
				<table className="w-full text-sm">
					<thead className="border-b text-left text-xs text-muted-foreground">
						<tr>
							<th scope="col" className="px-3 py-2 font-normal">
								<span className="sr-only">{copy.table}</span>
							</th>
							<th scope="col" className="px-3 py-2 text-right font-normal">
								{copy.rows}
							</th>
							<th scope="col" className="px-3 py-2 text-right font-normal">
								{copy.size}
							</th>
							<th scope="col" className="px-3 py-2 font-normal">
								{copy.span}
							</th>
							<th scope="col" className="px-3 py-2 font-normal">
								{copy.keep}
							</th>
						</tr>
					</thead>
					<tbody className="divide-y">
						{tables.toSorted(byTable).map((table) => (
							<TableRow
								key={table.table}
								table={table}
								draft={draft}
								now={now}
								onChange={change}
							/>
						))}
					</tbody>
				</table>
			</div>
			<div className="flex flex-wrap items-start gap-3 rounded-lg border p-3">
				<div className="flex flex-col gap-0.5">
					<span className="text-sm font-medium">{copy.bodyRetention}</span>
					<span className="max-w-md text-xs text-muted-foreground">{copy.bodyHint}</span>
				</div>
				<RetentionControl
					rule={BODY_RULE}
					draft={draft}
					label={copy.bodyRetention}
					now={now}
					onChange={(value) => change(BODY_RULE, value)}
				/>
			</div>
			<div className="flex flex-wrap items-center gap-3">
				<Button type="submit" size="sm" disabled={changes === 0 || !body || save.isPending}>
					{save.isPending ? copy.saving : copy.save}
				</Button>
				{changes > 0 && (
					<Button type="button" size="sm" variant="ghost" onClick={() => setDraft(saved)}>
						{fundamentalsCopy.settings.reset}
					</Button>
				)}
				<span className="flex-1" />
				{prune.data && <PruneOutcome result={prune.data} />}
				<Button
					type="button"
					size="sm"
					variant="outline"
					disabled={prune.isPending || changes > 0}
					title={changes > 0 ? copy.saveFirst : undefined}
					onClick={() => prune.mutate(undefined)}
				>
					{prune.isPending ? copy.pruning : copy.prune}
				</Button>
			</div>
		</form>
	)
}

export const StorageSection = () => {
	const settings = useMacroSettings()
	const storage = useStorage()
	return (
		<PageSection title={copy.title}>
			<p className="max-w-3xl text-sm text-muted-foreground">{copy.description}</p>
			{settings.isPending && <PageLoading />}
			{settings.data && (
				<DataState query={storage} empty={false}>
					{storage.data && (
						<StorageForm
							key={JSON.stringify(settings.data)}
							settings={settings.data}
							tables={storage.data}
						/>
					)}
				</DataState>
			)}
		</PageSection>
	)
}
