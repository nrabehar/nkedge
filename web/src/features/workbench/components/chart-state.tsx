import { NkChartCandles, NkSearch } from '@/shared/icons'
import { useId } from 'react'

import { Button } from '@ui/button'

import { workbenchCopy } from '../copy'

export type ChartStateKind = 'choose' | 'loading' | 'error' | 'empty'

type ChartStateProps = {
	kind: ChartStateKind
	onRetry: () => void
	onChooseSymbol: (() => void) | undefined
}

const SKELETON_BARS = 56
const SKELETON_WIDTH = 600
const SKELETON_HEIGHT = 220
const SKELETON_SWEEP = 240

const skeleton = Array.from({ length: SKELETON_BARS }, (_, index) => {
	const wave = Math.sin(index / 6) * 40 + Math.sin(index / 2.3) * 12 + Math.cos(index / 11) * 26
	const mid = SKELETON_HEIGHT / 2 - wave
	const body = 10 + Math.abs(Math.sin(index * 1.7)) * 22
	const wick = body + 8 + Math.abs(Math.cos(index * 2.3)) * 16
	const slot = SKELETON_WIDTH / SKELETON_BARS
	return { x: index * slot + slot * 0.2, width: slot * 0.6, mid, body, wick }
})

const prefersReducedMotion = (): boolean =>
	window.matchMedia('(prefers-reduced-motion: reduce)').matches

const CandleSkeleton = () => {
	const gradient = `skeleton${useId().replace(/[^a-zA-Z0-9_-]/g, '')}`
	const still = prefersReducedMotion()
	return (
		<svg
			aria-hidden
			viewBox={`0 0 ${String(SKELETON_WIDTH)} ${String(SKELETON_HEIGHT)}`}
			preserveAspectRatio="none"
			className="h-40 w-full max-w-2xl text-muted-foreground"
		>
			<defs>
				<linearGradient
					id={gradient}
					gradientUnits="userSpaceOnUse"
					x1={-SKELETON_SWEEP}
					x2={0}
					y1={0}
					y2={0}
				>
					<stop offset="0" stopColor="currentColor" stopOpacity={0.12} />
					<stop offset="0.5" stopColor="currentColor" stopOpacity={0.32} />
					<stop offset="1" stopColor="currentColor" stopOpacity={0.12} />
					{!still && (
						<animateTransform
							attributeName="gradientTransform"
							type="translate"
							from="0 0"
							to={`${String(SKELETON_WIDTH + SKELETON_SWEEP)} 0`}
							dur="1.6s"
							repeatCount="indefinite"
						/>
					)}
				</linearGradient>
			</defs>
			<g fill={`url(#${gradient})`}>
				{skeleton.map((bar) => (
					<g key={bar.x}>
						<rect
							x={bar.x + bar.width / 2 - 0.75}
							y={bar.mid - bar.wick / 2}
							width={1.5}
							height={bar.wick}
						/>
						<rect
							x={bar.x}
							y={bar.mid - bar.body / 2}
							width={bar.width}
							height={bar.body}
							rx={1}
						/>
					</g>
				))}
			</g>
		</svg>
	)
}

export const ChartState = ({ kind, onRetry, onChooseSymbol }: ChartStateProps) => {
	const copy = workbenchCopy.status
	if (kind === 'loading') {
		return (
			<output className="absolute inset-0 z-20 flex flex-col items-center justify-center gap-4 bg-background px-10">
				<CandleSkeleton />
				<p className="text-xs text-muted-foreground">{copy.loading}</p>
			</output>
		)
	}
	const text =
		kind === 'choose'
			? { title: copy.chooseInstrument, hint: copy.chooseInstrumentHint }
			: kind === 'error'
				? { title: copy.error, hint: copy.errorHint }
				: { title: copy.empty, hint: copy.emptyHint }
	const Frame = kind === 'error' ? 'div' : 'output'
	return (
		<Frame
			role={kind === 'error' ? 'alert' : undefined}
			className="absolute inset-0 z-20 flex items-center justify-center bg-background"
		>
			<div className="enter flex max-w-sm flex-col items-center gap-3 text-center">
				<span className="flex size-11 items-center justify-center rounded-md border bg-card text-muted-foreground">
					<NkChartCandles className="size-5" />
				</span>
				<div className="flex flex-col gap-1">
					<p className="text-sm font-medium text-foreground">{text.title}</p>
					<p className="text-xs text-pretty text-muted-foreground">{text.hint}</p>
				</div>
				{kind === 'error' && (
					<Button variant="outline" size="sm" onClick={onRetry}>
						{copy.retry}
					</Button>
				)}
				{kind === 'choose' && onChooseSymbol && (
					<Button size="sm" onClick={onChooseSymbol}>
						<NkSearch />
						{copy.search}
					</Button>
				)}
			</div>
		</Frame>
	)
}
