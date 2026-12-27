import { IconArrowDownRight, IconArrowUpRight, IconMinus } from '@tabler/icons-react'

import { cn } from '$/cn'
import { formatDecimal } from '$/format-decimal'
import { Status } from '@ui/status'

import type { Analysis } from '../api/analysis-api'
import { analysisCopy as copy, ruleText } from '../copy'
import {
	balanceOf,
	factorReadings,
	leanOf,
	outcomeOf,
	strongestParts,
	type Lean,
	type ProofOutcome,
} from '../engine/reading'
import { frameName, horizonName, priceDecimals } from '../engine/words'

export const LEAN_ICONS = {
	up: IconArrowUpRight,
	down: IconArrowDownRight,
	flat: IconMinus,
} as const
export const LEAN_TONES: Record<Lean, string> = {
	up: 'text-up',
	down: 'text-down',
	flat: 'text-muted-foreground',
}
const LEVELS: Record<ProofOutcome, 'fine' | 'warning'> = {
	passed: 'fine',
	losing: 'warning',
	unclear: 'warning',
	few: 'warning',
}

const percent = new Intl.NumberFormat(undefined, { style: 'percent' })
const clock = new Intl.DateTimeFormat(undefined, { hour: '2-digit', minute: '2-digit' })
const month = new Intl.DateTimeFormat(undefined, { month: 'long', year: 'numeric' })
const moment = new Intl.DateTimeFormat(undefined, {
	day: 'numeric',
	month: 'short',
	hour: '2-digit',
	minute: '2-digit',
})
const price = (value: number): string =>
	formatDecimal(value.toFixed(priceDecimals(value)), {
		maximumFractionDigits: priceDecimals(value),
	})

export const ProofNote = ({ analysis }: { analysis: Analysis }) => {
	const { proof, missing } = analysis
	if (missing.length > 0)
		return (
			<p className="text-sm text-muted-foreground">
				{copy.incomplete(missing.map(frameName).join(', '))}
			</p>
		)
	if (!proof) return <Status level="busy">{copy.testing}</Status>
	const outcome = outcomeOf(proof)
	return (
		<div className="flex flex-col gap-1.5">
			<Status level={LEVELS[outcome]}>{copy.outcomes[outcome]}</Status>
			{proof.cases > 0 && (
				<p className="text-sm text-pretty text-muted-foreground">
					{copy.proof(
						percent.format(proof.hitRate),
						proof.cases.toLocaleString(),
						horizonName(proof.horizonMinutes),
					)}{' '}
					{proof.averageMove > 0 ? copy.proofCost.gain : copy.proofCost.loss}{' '}
					{copy.proofPeriods(proof.goodPeriods, proof.periods)}
				</p>
			)}
		</div>
	)
}

export const FrameList = ({ analysis }: { analysis: Analysis }) => (
	<section className="flex flex-col gap-2">
		<h3 className="text-sm font-medium">{copy.frames}</h3>
		<ul className="flex flex-col divide-y">
			{analysis.frames.map((frame) => {
				const lean = leanOf(frame.score)
				const Icon = LEAN_ICONS[lean]
				const reasons = strongestParts(frame)
				return (
					<li
						key={frame.resolution}
						className="grid grid-cols-[5.5rem_4rem_minmax(0,1fr)] items-center gap-2 py-2 text-sm"
					>
						<span className="text-muted-foreground">{frameName(frame.resolution)}</span>
						<span
							className={cn(
								'inline-flex items-center gap-1 font-medium',
								LEAN_TONES[lean],
							)}
						>
							<Icon aria-hidden="true" className="size-4" />
							{copy.leans[lean]}
						</span>
						<span className="text-pretty text-muted-foreground">
							{reasons.length === 0
								? copy.mixed
								: reasons
										.map(({ part, lean: way }) => copy.parts[part][way])
										.join(', ')}
						</span>
					</li>
				)
			})}
		</ul>
	</section>
)

export const LevelList = ({ analysis }: { analysis: Analysis }) => {
	const rows = [
		{ label: copy.resistance, level: analysis.resistance },
		{ label: copy.support, level: analysis.support },
	]
	if (rows.every((row) => !row.level)) return null
	return (
		<section className="flex flex-col gap-2">
			<h3 className="text-sm font-medium">{copy.levels}</h3>
			<dl className="flex flex-col gap-1.5 text-sm">
				{rows.map(
					({ label, level }) =>
						level && (
							<div key={label} className="flex flex-wrap items-baseline gap-x-2">
								<dt className="w-16 text-muted-foreground">{label}</dt>
								<dd className="font-data">{price(level.price)}</dd>
								<dd className="text-xs text-muted-foreground">
									{copy.touches(level.touches)}
								</dd>
							</div>
						),
				)}
			</dl>
		</section>
	)
}

const LeanMark = ({ lean }: { lean: Lean }) => {
	const Icon = LEAN_ICONS[lean]
	return (
		<span className={cn('inline-flex items-center gap-1 font-medium', LEAN_TONES[lean])}>
			<Icon aria-hidden="true" className="size-4" />
			{copy.pushes[lean]}
		</span>
	)
}

export const EconomyList = ({ analysis }: { analysis: Analysis }) => {
	const { economy, news } = analysis
	if (!economy && !news) return null
	const readings = economy ? factorReadings(economy.factors) : []
	return (
		<section className="flex flex-col gap-2">
			<h3 className="text-sm font-medium">{copy.economy}</h3>
			{news && (
				<Status level="warning">
					{copy.newsUntil(news.title, clock.format(news.until))}
				</Status>
			)}
			{economy && readings.length === 0 && (
				<p className="text-sm text-muted-foreground">{copy.noFactor}</p>
			)}
			{readings.length > 0 && (
				<ul className="flex flex-col divide-y">
					{readings.map(({ factor, lean }) => (
						<li
							key={factor}
							className="flex items-center justify-between gap-3 py-2 text-sm"
						>
							<span className="text-muted-foreground">{copy.factors[factor]}</span>
							<LeanMark lean={lean} />
						</li>
					))}
				</ul>
			)}
			{economy && readings.length > 0 && (
				<p className="text-xs text-pretty text-muted-foreground">
					{copy.economyStates[economy.proven ? economy.alignment : 'unproven']}
				</p>
			)}
		</section>
	)
}

export const EdgeNote = ({ analysis }: { analysis: Analysis }) => {
	const { edge } = analysis
	const text = copy.edge
	const rule = edge?.rule ? ruleText(edge.rule.style, edge.rule.economy) : ''
	const seen = edge?.search
	const unseen = edge?.unseen
	return (
		<section className="flex flex-col gap-1.5 text-sm text-pretty text-muted-foreground">
			<h3 className="font-medium text-foreground">{text.title}</h3>
			{!edge && <p>{text.off}</p>}
			{edge?.status === 'found' && unseen && (
				<>
					<p className="text-foreground">{text.found(rule)}</p>
					<p>
						{text.foundProof(
							percent.format(unseen.hitRate),
							unseen.cases.toLocaleString(),
						)}
					</p>
				</>
			)}
			{edge?.status === 'failed_unseen' && seen && (
				<p>{text.failed(edge.trials, rule, month.format(seen.to))}</p>
			)}
			{edge?.status === 'none' && <p>{text.none(edge.trials)}</p>}
			{edge?.status === 'short_history' && <p>{text.short}</p>}
			{edge && <p className="text-xs">{text.again(moment.format(edge.computedAt))}</p>}
		</section>
	)
}

export const LeanChips = ({ analysis }: { analysis: Analysis }) => {
	const technical = balanceOf(analysis.frames.map((frame) => leanOf(frame.score)))
	const economy = analysis.economy
		? balanceOf(factorReadings(analysis.economy.factors).map((item) => item.lean))
		: undefined
	const items = [
		{ label: copy.chip.technical, lean: technical },
		...(economy ? [{ label: copy.chip.economy, lean: economy }] : []),
	]
	return (
		<span className="flex flex-wrap gap-x-3 text-xs text-muted-foreground">
			{items.map(({ label, lean }) => {
				const Icon = LEAN_ICONS[lean]
				return (
					<span key={label} className="inline-flex items-center gap-0.5">
						{label}
						<Icon aria-hidden="true" className={cn('size-3.5', LEAN_TONES[lean])} />
						<span className="sr-only">{copy.leans[lean]}</span>
					</span>
				)
			})}
		</span>
	)
}
