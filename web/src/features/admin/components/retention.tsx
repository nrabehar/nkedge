import { useId, useState } from 'react'

import { cn } from '$/cn'
import { Button } from '@ui/button'
import { Input } from '@ui/input'

import { adminApi } from '../api/admin-api'
import type { AdminStorage, AdminTarget } from '../api/admin-api'
import { formatDay, formatMoment } from '../engine/collection'
import {
	SIZE_UNITS,
	formatBars,
	formatBytes,
	formatCount,
	limitPresets,
	parseSize,
	previewBudget,
	sizeInput,
	sizeOf,
	type SeriesPreview,
	type SizeUnit,
} from '../engine/storage'
import { useAdminMutation } from '../hooks/use-admin'
import { adminCopy as copy, fill } from '../copy'
import { ConfirmButton } from './confirm-button'
import { Fact } from './fact'

type Scope = 'pair' | 'all'

const NO_LIMIT = 'none'
const CUSTOM = 'custom'

const pill =
	'inline-flex cursor-pointer items-center rounded-full border px-3 py-1.5 font-mono text-xs tabular-nums transition-colors select-none hover:border-foreground/40 has-checked:border-up has-checked:bg-up/12 has-checked:text-foreground has-focus-visible:ring-2 has-focus-visible:ring-ring'

const caption = 'font-mono text-[0.65rem] tracking-[0.14em] text-muted-foreground uppercase'

const budgetOf = (choice: string, custom: string, unit: SizeUnit): number | null | undefined => {
	if (choice === NO_LIMIT) return null
	if (choice !== CUSTOM) return Number(choice)
	return parseSize(custom, unit)
}

const SplitBar = ({
	series,
	previews,
}: {
	series: readonly AdminTarget[]
	previews: readonly SeriesPreview[]
}) => (
	<div aria-hidden="true" className="flex h-11 w-full gap-0.5 overflow-hidden rounded-md">
		{series.map((item, index) => {
			const kept = previews[index]?.keptBars ?? item.storedBars
			const share = item.storedBars === 0 ? 1 : kept / item.storedBars
			return (
				<div
					key={item.id}
					className="relative flex min-w-1 overflow-hidden"
					style={{ flexGrow: Math.max(item.storedBytes, 1), flexBasis: 0 }}
				>
					<div className="h-full flex-1 bg-destructive/10 bg-[repeating-linear-gradient(135deg,color-mix(in_oklab,var(--destructive)_60%,transparent)_0_1.5px,transparent_1.5px_6px)]" />
					<div
						className="h-full bg-up/45 transition-[width] duration-300 ease-out motion-reduce:transition-none"
						style={{ width: `${share * 100}%` }}
					/>
					<span className="absolute inset-0 flex items-center truncate px-1.5 font-mono text-[0.65rem] font-semibold text-foreground">
						{item.resolution}
					</span>
				</div>
			)
		})}
	</div>
)

const Gauge = ({ used, max }: { used: number; max: number }) => (
	<div aria-hidden="true" className="h-1.5 w-full overflow-hidden rounded-full bg-muted">
		<div
			className={cn('h-full rounded-full', used > max ? 'bg-destructive' : 'bg-up')}
			style={{ width: `${Math.min(used / max, 1) * 100}%` }}
		/>
	</div>
)

export const Retention = ({
	target,
	all,
	storage,
}: {
	target: AdminTarget
	all: readonly AdminTarget[]
	storage: AdminStorage
}) => {
	const id = useId()
	const pair = all.filter((item) => item.instrumentId === target.instrumentId)
	const pairs = [...new Set(all.map((item) => item.instrumentId))]
	const used = sizeOf(pair).bytes
	const current = target.budgetBytes ?? null
	const presets = limitPresets(storage.minBudget, Math.max(used, storage.minBudget + 1))
	const initial = current === null ? undefined : sizeInput(current)
	const [choice, setChoice] = useState<string>(
		current === null ? NO_LIMIT : presets.includes(current) ? String(current) : CUSTOM,
	)
	const [custom, setCustom] = useState(initial?.value ?? '')
	const [unit, setUnit] = useState<SizeUnit>(initial?.unit ?? 'MB')
	const [scope, setScope] = useState<Scope>('pair')

	const save = useAdminMutation(
		(args: { instrumentIds: string[]; maxBytes: number | null }) =>
			adminApi.setBudgets(args.instrumentIds, args.maxBytes),
		{ success: () => copy.retention.saved },
	)

	const budget = budgetOf(choice, custom, unit)
	const accepted =
		budget !== undefined &&
		(budget === null || (budget >= storage.minBudget && budget <= storage.maxBudget))
			? budget
			: undefined
	const invalid = accepted === undefined
	const chosen = scope === 'pair' ? [target.instrumentId] : pairs
	const previews =
		accepted === undefined
			? []
			: chosen.map((instrumentId) =>
					previewBudget(
						all.filter((item) => item.instrumentId === instrumentId),
						accepted,
						storage.bytesPerBar,
					),
				)
	const removed = previews.reduce((sum, item) => sum + item.removedBars, 0)
	const freed = previews.reduce((sum, item) => sum + item.freedBytes, 0)
	const own = previewBudget(pair, accepted ?? current, storage.bytesPerBar).series
	const unchanged = scope === 'pair' && accepted === current
	const apply = () => {
		if (accepted === undefined) return
		save.mutate({ instrumentIds: chosen, maxBytes: accepted })
	}

	return (
		<section aria-labelledby={`${id}-heading`} className="flex flex-col gap-4">
			<h3 id={`${id}-heading`} className={caption}>
				{copy.retention.heading}
			</h3>

			<dl className="grid grid-cols-2 gap-x-6 gap-y-4">
				<Fact term={copy.retention.stored}>
					{target.measuredAt ? (
						<>
							<span className="text-xl">{formatBars(target.storedBars)}</span>{' '}
							<span className="text-xs text-muted-foreground">
								{fill(copy.retention.bars, {
									count: formatCount(target.storedBars),
								})}
							</span>
						</>
					) : (
						<span className="text-muted-foreground">{copy.retention.measuring}</span>
					)}
				</Fact>
				<Fact term={copy.retention.size}>
					<span className="text-xl">
						{target.measuredAt ? formatBytes(target.storedBytes) : '—'}
					</span>
				</Fact>
				<Fact term={copy.retention.first}>{formatMoment(target.storedFrom)}</Fact>
				<Fact term={copy.retention.last}>{formatMoment(target.storedTo)}</Fact>
				<Fact term={copy.retention.requested}>
					{target.since.getTime() <= 0
						? copy.retention.everything
						: formatDay(target.since)}
				</Fact>
				{target.retainedFrom && (
					<Fact term={copy.retention.trimmed}>{formatMoment(target.retainedFrom)}</Fact>
				)}
			</dl>

			<form
				aria-labelledby={`${id}-pair`}
				className="flex flex-col gap-5 rounded-xl border bg-background/60 p-4"
				onSubmit={(event) => {
					event.preventDefault()
					if (removed === 0) apply()
				}}
			>
				<div className="flex flex-col gap-2">
					<div className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1">
						<h4 id={`${id}-pair`} className="text-sm font-medium">
							{fill(copy.retention.pair, { symbol: target.symbol })}
						</h4>
						<p className="font-mono text-xs text-muted-foreground tabular-nums">
							{current === null
								? fill(copy.retention.unlimitedUse, { used: formatBytes(used) })
								: fill(copy.retention.used, {
										used: formatBytes(used),
										max: formatBytes(current),
									})}
						</p>
					</div>
					{current !== null && <Gauge used={used} max={current} />}
				</div>

				<fieldset className="flex flex-col gap-2">
					<legend className="mb-2 text-sm font-medium">
						{fill(copy.retention.budget, { symbol: target.symbol })}
					</legend>
					<div className="flex flex-wrap gap-1.5">
						<label className={pill}>
							<input
								type="radio"
								name={`${id}-budget`}
								value={NO_LIMIT}
								checked={choice === NO_LIMIT}
								onChange={() => setChoice(NO_LIMIT)}
								className="sr-only"
							/>
							{copy.retention.unlimited}
						</label>
						{presets.map((value) => (
							<label key={value} className={pill}>
								<input
									type="radio"
									name={`${id}-budget`}
									value={value}
									checked={choice === String(value)}
									onChange={() => setChoice(String(value))}
									className="sr-only"
								/>
								{formatBytes(value)}
							</label>
						))}
						<label className={pill}>
							<input
								type="radio"
								name={`${id}-budget`}
								value={CUSTOM}
								checked={choice === CUSTOM}
								onChange={() => setChoice(CUSTOM)}
								className="sr-only"
							/>
							{copy.retention.custom}
						</label>
					</div>
					{choice === CUSTOM && (
						<div className="flex flex-col gap-1 text-xs text-muted-foreground">
							<div className="flex items-end gap-2">
								<label className="flex flex-1 flex-col gap-1">
									{copy.retention.customLabel}
									<Input
										inputMode="decimal"
										autoComplete="off"
										value={custom}
										onChange={(event) => setCustom(event.target.value)}
										aria-invalid={invalid}
										aria-describedby={`${id}-range`}
										className="font-mono"
									/>
								</label>
								<label className="flex flex-col gap-1">
									{copy.retention.unit}
									<select
										value={unit}
										onChange={(event) => {
											const next = SIZE_UNITS.find(
												(item) => item === event.target.value,
											)
											if (next) setUnit(next)
										}}
										className="h-9 rounded-md border bg-background px-2 font-mono text-sm text-foreground focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none"
									>
										{SIZE_UNITS.map((item) => (
											<option key={item} value={item}>
												{item}
											</option>
										))}
									</select>
								</label>
							</div>
							<span id={`${id}-range`} className={cn(invalid && 'text-destructive')}>
								{fill(copy.retention.range, {
									min: formatBytes(storage.minBudget),
									max: formatBytes(storage.maxBudget),
								})}
							</span>
						</div>
					)}
				</fieldset>

				<fieldset className="flex flex-col gap-2">
					<legend className="mb-2 text-sm font-medium">{copy.retention.applyTo}</legend>
					<div className="flex flex-wrap gap-1.5">
						{(['pair', 'all'] as const).map((item) => (
							<label key={item} className={cn(pill, 'font-sans')}>
								<input
									type="radio"
									name={`${id}-scope`}
									value={item}
									checked={scope === item}
									onChange={() => setScope(item)}
									className="sr-only"
								/>
								{item === 'pair'
									? fill(copy.retention.scopes.pair, { symbol: target.symbol })
									: fill(copy.retention.scopes.all, { count: pairs.length })}
							</label>
						))}
					</div>
				</fieldset>

				<figure className="flex flex-col gap-2">
					<figcaption className="flex flex-col gap-0.5">
						<span className={caption}>
							{fill(copy.retention.split, { symbol: target.symbol })}
						</span>
						<span className="text-xs text-muted-foreground">
							{copy.retention.splitHint}
						</span>
					</figcaption>
					<SplitBar series={pair} previews={own} />
					<table className="w-full font-mono text-xs tabular-nums">
						<thead className="text-muted-foreground">
							<tr>
								<th scope="col" className="py-1 text-left font-normal">
									{copy.retention.columns.series}
								</th>
								<th scope="col" className="py-1 text-right font-normal">
									{copy.retention.columns.now}
								</th>
								<th scope="col" className="py-1 text-right font-normal">
									{copy.retention.columns.after}
								</th>
								<th scope="col" className="py-1 text-right font-normal">
									{copy.retention.columns.from}
								</th>
							</tr>
						</thead>
						<tbody>
							{pair.map((item, index) => {
								const preview = own[index]
								const trimmed = (preview?.removedBars ?? 0) > 0
								return (
									<tr
										key={item.id}
										aria-current={item.id === target.id ? 'true' : undefined}
										className="border-t text-muted-foreground aria-[current=true]:text-foreground"
									>
										<th scope="row" className="py-1 text-left font-semibold">
											{item.resolution}
										</th>
										<td className="py-1 text-right">
											{formatBars(item.storedBars)}
										</td>
										<td
											className={cn(
												'py-1 text-right',
												trimmed && 'text-destructive',
											)}
										>
											{formatBars(preview?.keptBars ?? item.storedBars)}
										</td>
										<td className="py-1 text-right">
											{preview?.keptFrom ? formatDay(preview.keptFrom) : '—'}
										</td>
									</tr>
								)
							})}
						</tbody>
					</table>
				</figure>

				<output aria-live="polite" className="text-sm text-muted-foreground">
					{invalid
						? copy.retention.invalid
						: removed > 0
							? fill(copy.retention.removes, {
									bars: formatCount(removed),
									bytes: formatBytes(freed),
								})
							: copy.retention.removesNothing}
				</output>

				<div className="flex flex-wrap gap-2">
					{removed > 0 ? (
						<ConfirmButton
							label={fill(copy.retention.applyRemoving, {
								bars: formatBars(removed),
							})}
							question={copy.retention.confirm}
							disabled={invalid || save.isPending}
							onConfirm={apply}
						/>
					) : (
						<Button
							type="submit"
							size="sm"
							disabled={invalid || unchanged || save.isPending}
						>
							{copy.retention.apply}
						</Button>
					)}
				</div>
			</form>
		</section>
	)
}
