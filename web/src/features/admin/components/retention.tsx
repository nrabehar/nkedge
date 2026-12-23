import { useId, useState } from 'react'

import { cn } from '$/cn'
import { Button } from '@ui/button'
import { Input } from '@ui/input'

import { adminApi } from '../api/admin-api'
import type { AdminStorage, AdminTarget } from '../api/admin-api'
import { formatDay, formatMoment } from '../engine/collection'
import {
	formatBars,
	formatBytes,
	formatCount,
	formatSpan,
	limitPresets,
	previewLimit,
} from '../engine/storage'
import { useAdminMutation } from '../hooks/use-admin'
import { adminCopy as copy, fill } from '../copy'
import { ConfirmButton } from './confirm-button'
import { Fact } from './fact'

type Scope = 'series' | 'instrument' | 'resolution' | 'all'

const SCOPES: readonly Scope[] = ['series', 'instrument', 'resolution', 'all']

const NO_LIMIT = 'none'
const CUSTOM = 'custom'

const inScope = (scope: Scope, target: AdminTarget) => (item: AdminTarget) => {
	if (scope === 'series') return item.id === target.id
	if (scope === 'instrument') return item.instrumentId === target.instrumentId
	if (scope === 'resolution') return item.resolution === target.resolution
	return true
}

const limitOf = (choice: string, custom: string): number | null | undefined => {
	if (choice === NO_LIMIT) return null
	if (choice !== CUSTOM) return Number(choice)
	const parsed = Number.parseInt(custom.replaceAll(/[\s,_]/g, ''), 10)
	return Number.isNaN(parsed) ? undefined : parsed
}

const pill =
	'inline-flex cursor-pointer items-center rounded-full border px-3 py-1.5 font-mono text-xs tabular-nums transition-colors select-none hover:border-foreground/40 has-checked:border-up has-checked:bg-up/12 has-checked:text-foreground has-focus-visible:ring-2 has-focus-visible:ring-ring'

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
	const current = target.maxBars ?? null
	const presets = limitPresets(storage.minBars, Math.max(target.storedBars, 1))
	const [choice, setChoice] = useState<string>(
		current === null ? NO_LIMIT : presets.includes(current) ? String(current) : CUSTOM,
	)
	const [custom, setCustom] = useState(current === null ? '' : String(current))
	const [scope, setScope] = useState<Scope>('series')

	const save = useAdminMutation(
		(args: { ids: string[]; maxBars: number | null }) =>
			adminApi.updateTargets(args.ids, { maxBars: args.maxBars }),
		{ success: () => copy.retention.saved },
	)

	const limit = limitOf(choice, custom)
	const accepted =
		limit !== undefined &&
		(limit === null || (limit >= storage.minBars && limit <= storage.maxBars))
			? limit
			: undefined
	const invalid = accepted === undefined
	const chosen = all.filter(inScope(scope, target))
	const previews =
		accepted === undefined
			? []
			: chosen.map((item) => previewLimit(item, accepted, storage.bytesPerBar))
	const removed = previews.reduce((sum, item) => sum + item.removedBars, 0)
	const freed = previews.reduce((sum, item) => sum + item.freedBytes, 0)
	const own =
		accepted === undefined ? undefined : previewLimit(target, accepted, storage.bytesPerBar)
	const unchanged = scope === 'series' && limit === current
	const apply = () => {
		if (accepted === undefined) return
		save.mutate({ ids: chosen.map((item) => item.id), maxBars: accepted })
	}

	const scopeLabel: Record<Scope, string> = {
		series: fill(copy.retention.scopes.series, {
			series: `${target.symbol} ${target.resolution}`,
		}),
		instrument: fill(copy.retention.scopes.instrument, { symbol: target.symbol }),
		resolution: fill(copy.retention.scopes.resolution, { resolution: target.resolution }),
		all: fill(copy.retention.scopes.all, { count: all.length }),
	}

	return (
		<section aria-labelledby={`${id}-heading`} className="flex flex-col gap-4">
			<h3
				id={`${id}-heading`}
				className="font-mono text-[0.65rem] tracking-[0.14em] text-muted-foreground uppercase"
			>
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
				<Fact term={copy.retention.limit}>
					{current === null
						? copy.retention.unlimited
						: fill(copy.retention.limited, { count: formatBars(current) })}
					{target.retainedFrom && (
						<span className="block text-xs text-muted-foreground">
							{fill(copy.retention.since, { date: formatDay(target.retainedFrom) })}
						</span>
					)}
				</Fact>
			</dl>

			<form
				className="flex flex-col gap-4 rounded-xl border bg-background/60 p-4"
				onSubmit={(event) => {
					event.preventDefault()
					if (removed === 0) apply()
				}}
			>
				<fieldset className="flex flex-col gap-2">
					<legend className="mb-2 text-sm font-medium">{copy.retention.keep}</legend>
					<div className="flex flex-wrap gap-1.5">
						<label className={pill}>
							<input
								type="radio"
								name={`${id}-limit`}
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
									name={`${id}-limit`}
									value={value}
									checked={choice === String(value)}
									onChange={() => setChoice(String(value))}
									className="sr-only"
								/>
								{formatBars(value)}
								<span className="sr-only"> {copy.retention.barsWord}</span>
							</label>
						))}
						<label className={pill}>
							<input
								type="radio"
								name={`${id}-limit`}
								value={CUSTOM}
								checked={choice === CUSTOM}
								onChange={() => setChoice(CUSTOM)}
								className="sr-only"
							/>
							{copy.retention.custom}
						</label>
					</div>
					{choice === CUSTOM && (
						<label className="flex flex-col gap-1 text-xs text-muted-foreground">
							{copy.retention.customLabel}
							<Input
								inputMode="numeric"
								autoComplete="off"
								value={custom}
								onChange={(event) => setCustom(event.target.value)}
								aria-invalid={invalid}
								aria-describedby={`${id}-range`}
								className="font-mono"
							/>
							<span id={`${id}-range`} className={cn(invalid && 'text-destructive')}>
								{fill(copy.retention.range, {
									min: formatCount(storage.minBars),
									max: formatCount(storage.maxBars),
								})}
							</span>
						</label>
					)}
				</fieldset>

				<fieldset className="flex flex-col gap-2">
					<legend className="mb-2 text-sm font-medium">{copy.retention.applyTo}</legend>
					<div className="flex flex-wrap gap-1.5">
						{SCOPES.map((item) => (
							<label key={item} className={cn(pill, 'font-sans')}>
								<input
									type="radio"
									name={`${id}-scope`}
									value={item}
									checked={scope === item}
									onChange={() => setScope(item)}
									className="sr-only"
								/>
								{scopeLabel[item]}
							</label>
						))}
					</div>
				</fieldset>

				<output aria-live="polite" className="text-sm text-muted-foreground">
					{invalid
						? copy.retention.invalid
						: removed > 0
							? fill(copy.retention.removes, {
									bars: formatCount(removed),
									bytes: formatBytes(freed),
								})
							: copy.retention.removesNothing}
					{own?.keptFrom && own.removedBars > 0 && target.storedTo && (
						<span className="block">
							{fill(copy.retention.keeps, {
								span: formatSpan(
									target.storedTo.getTime() - own.keptFrom.getTime(),
								),
								date: formatDay(own.keptFrom),
							})}
						</span>
					)}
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
