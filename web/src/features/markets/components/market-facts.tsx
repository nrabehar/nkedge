import { IconArrowDown, IconArrowUp, IconMinus } from '@tabler/icons-react'
import { Link } from '@tanstack/react-router'

import { analysisCopy, frameName } from '#/analysis'
import { cn } from '$/cn'
import { Status } from '@ui/status'

import type { Lean, MarketFacts, Movement } from '../api/schemas'
import { marketsCopy as copy } from '../copy'
import { percentText } from '../engine/numbers'
import { releaseName } from '../engine/release-name'
import { frameCode, headlineOf, openingText, placeOf, waitText } from '../engine/words'
import { Hint } from './hint'

const leanTone = (lean: Lean): string =>
	lean === 'up' ? 'text-up' : lean === 'down' ? 'text-down' : 'text-muted-foreground'

const ARROWS = { up: IconArrowUp, down: IconArrowDown, flat: IconMinus } as const

export const LeanArrow = ({ lean, className }: { lean: Lean; className?: string }) => {
	const Arrow = ARROWS[lean]
	return <Arrow aria-hidden="true" className={cn('size-4 shrink-0', leanTone(lean), className)} />
}

export const ChangeText = ({
	change,
	className,
}: {
	change: number | null
	className?: string
}) => (
	<span
		className={cn(
			'font-data tabular-nums',
			leanTone(change === null || change === 0 ? 'flat' : change > 0 ? 'up' : 'down'),
			className,
		)}
	>
		{change === null ? '–' : percentText(change)}
	</span>
)

export const ClockLine = ({ clock, now }: { clock: MarketFacts['clock']; now: number }) => {
	if (clock.state === 'late') return <Status level="warning">{copy.states.late}</Status>
	if (clock.state === 'open') return <span>{copy.states.open}</span>
	return (
		<span>
			{clock.opensAt
				? copy.states.opens(openingText(Date.parse(clock.opensAt), now))
				: copy.states.closed}
		</span>
	)
}

const FILLED: Record<Movement, number> = { calm: 1, quiet: 2, usual: 3, busy: 4, lively: 5 }

export const MovementMark = ({ market }: { market: MarketFacts }) => {
	const level = market.movement
	const ratio = market.metrics?.volatility?.ratio
	if (!level || ratio === undefined) return <span className="text-muted-foreground">–</span>
	const strong = level === 'calm' || level === 'lively'
	return (
		<Hint text={copy.movement.detail(ratio.toFixed(1))}>
			<span className="inline-flex items-center gap-2">
				<span aria-hidden="true" className="flex items-end gap-0.5">
					{[1, 2, 3, 4, 5].map((step) => (
						<span
							key={step}
							className={cn(
								'w-1 rounded-full',
								step <= FILLED[level] ? 'bg-foreground/70' : 'bg-border',
							)}
							style={{ height: `${4 + step * 2}px` }}
						/>
					))}
				</span>
				<span className={cn('text-sm', !strong && 'text-muted-foreground')}>
					{copy.movement[level]}
				</span>
			</span>
		</Hint>
	)
}

export const TrendArrows = ({
	frames,
}: {
	frames: NonNullable<MarketFacts['advice']>['frames']
}) => (
	<span className="inline-flex gap-2">
		{frames.map(({ resolution, lean }) => {
			const text = copy.trendOf(frameName(resolution), copy.leans[lean])
			return (
				<Hint key={resolution} text={text}>
					<span className="flex flex-col items-center">
						<LeanArrow lean={lean} />
						<span
							aria-hidden="true"
							className="font-data text-[11px] text-muted-foreground"
						>
							{frameCode(resolution)}
						</span>
						<span className="sr-only">{text}</span>
					</span>
				</Hint>
			)
		})}
	</span>
)

export const AdviceText = ({ advice }: { advice: MarketFacts['advice'] }) => {
	if (!advice) return <span className="text-muted-foreground">{copy.noAdvice}</span>
	const headline = headlineOf(advice)
	const lean: Lean =
		advice.verdict === 'up' || advice.verdict === 'down' ? advice.verdict : 'flat'
	const { title, text } = analysisCopy.headlines[headline]
	return (
		<Hint text={text}>
			<span className="flex flex-col">
				<span className="flex items-center gap-1 text-sm font-medium">
					{lean !== 'flat' && <LeanArrow lean={lean} />}
					{title}
				</span>
				{lean !== 'flat' && (
					<span className="text-xs text-muted-foreground">
						{advice.proven ? copy.proven : copy.notProven}
					</span>
				)}
			</span>
		</Hint>
	)
}

export const EconomyText = ({ advice }: { advice: MarketFacts['advice'] }) => {
	const economy = advice?.economy
	if (!economy) return <span className="text-muted-foreground">–</span>
	return (
		<span className="flex flex-col">
			<span className="flex items-center gap-1 text-sm font-medium">
				{economy.lean !== 'flat' && <LeanArrow lean={economy.lean} />}
				{analysisCopy.pushes[economy.lean]}
			</span>
			{economy.lean !== 'flat' && (
				<span className="text-xs text-muted-foreground">
					{economy.proven ? copy.proven : copy.notProven}
				</span>
			)}
		</span>
	)
}

export const NextNews = ({ news, now }: { news: MarketFacts['news']; now: number }) => {
	const next = news?.next
	if (!next) return <span className="text-sm text-muted-foreground">{copy.noNews}</span>
	const wait = waitText(Date.parse(next.scheduledAt), now)
	return (
		<Link
			to="/economy"
			search={{ release: next.id }}
			className="flex min-w-0 flex-col rounded-sm text-sm outline-none hover:underline focus-visible:ring-2 focus-visible:ring-ring"
		>
			<span className="font-medium">{wait === copy.now ? wait : copy.news(wait)}</span>
			<span
				className="truncate text-xs text-muted-foreground"
				title={`${placeOf(next.subject)}, ${next.title}`}
			>
				{placeOf(next.subject)}, {releaseName(next.title)}
			</span>
		</Link>
	)
}
