import { useId } from 'react'

import { cn } from '$/cn'

import { traceOf } from '../engine/signal'

export type TraceTone = 'up' | 'down' | 'warning' | 'info' | 'idle'

const TONE: Record<TraceTone, string> = {
	up: 'text-up',
	down: 'text-down',
	warning: 'text-warning',
	info: 'text-info',
	idle: 'text-muted-foreground/60',
}

const WIDTH = 120
const HEIGHT = 40

type TraceProps = {
	values: readonly number[] | undefined
	tone: TraceTone
	live?: boolean
	fade?: number
	className?: string
}

export const Trace = ({ values, tone, live = false, fade = 0, className }: TraceProps) => {
	const id = useId()
	const shape = values ? traceOf(values, WIDTH, HEIGHT) : undefined

	if (!shape) {
		return (
			<span aria-hidden="true" className={cn('relative block', TONE.idle, className)}>
				<span
					className={cn(
						'absolute inset-x-0 top-1/2 h-px bg-current opacity-50',
						values === undefined && 'animate-pulse motion-reduce:animate-none',
					)}
				/>
			</span>
		)
	}

	const fadeStart = 1 - fade * 0.6

	return (
		<span aria-hidden="true" className={cn('relative block', TONE[tone], className)}>
			<svg
				viewBox={`0 0 ${WIDTH} ${HEIGHT}`}
				preserveAspectRatio="none"
				className="trace-reveal absolute inset-0 size-full overflow-visible"
			>
				<defs>
					<linearGradient id={`${id}-fill`} x1="0" y1="0" x2="0" y2="1">
						<stop offset="0" stopColor="currentColor" stopOpacity="0.22" />
						<stop offset="1" stopColor="currentColor" stopOpacity="0" />
					</linearGradient>
					<linearGradient id={`${id}-fade`} x1="0" y1="0" x2="1" y2="0">
						<stop offset="0" stopColor="white" stopOpacity="1" />
						<stop offset={fadeStart} stopColor="white" stopOpacity="1" />
						<stop offset="1" stopColor="white" stopOpacity={1 - fade * 0.85} />
					</linearGradient>
					<mask id={`${id}-mask`} maskContentUnits="userSpaceOnUse">
						<rect
							x="-4"
							y="-4"
							width={WIDTH + 8}
							height={HEIGHT + 8}
							fill={`url(#${id}-fade)`}
						/>
					</mask>
				</defs>
				<g mask={`url(#${id}-mask)`}>
					<path d={shape.area} fill={`url(#${id}-fill)`} />
					<path
						d={shape.line}
						fill="none"
						stroke="currentColor"
						strokeWidth={1.5}
						strokeLinejoin="round"
						strokeLinecap="round"
						vectorEffect="non-scaling-stroke"
						className="trace-line"
					/>
				</g>
			</svg>
			{live && fade === 0 && (
				<span
					className="absolute size-1.5 -translate-1/2 animate-in delay-700 duration-300 fill-mode-backwards fade-in-0 motion-reduce:animate-none"
					style={{
						left: `${(shape.head.x / WIDTH) * 100}%`,
						top: `${(shape.head.y / HEIGHT) * 100}%`,
					}}
				>
					<span className="led-live block size-full rounded-full bg-current" />
				</span>
			)}
		</span>
	)
}
