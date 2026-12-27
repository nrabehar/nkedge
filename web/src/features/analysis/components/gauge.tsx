import { cn } from '$/cn'

import { analysisCopy as copy } from '../copy'
import { needlePoint } from '../engine/reading'

const RADIUS = 80
const ZONES = [
	{ from: -1, to: -0.33, tone: 'stroke-down' },
	{ from: -0.3, to: 0.3, tone: 'stroke-muted-foreground/40' },
	{ from: 0.33, to: 1, tone: 'stroke-up' },
] as const

const arc = (from: number, to: number): string => {
	const start = needlePoint(from, RADIUS)
	const end = needlePoint(to, RADIUS)
	return `M${start.x} ${start.y} A${RADIUS} ${RADIUS} 0 0 1 ${end.x} ${end.y}`
}

type GaugeProps = { score: number; proven: boolean; title: string; className?: string }

export const Gauge = ({ score, proven, title, className }: GaugeProps) => {
	const angle = Math.max(-1, Math.min(1, score)) * 90
	return (
		<svg
			viewBox="-96 -92 192 116"
			role="img"
			aria-label={copy.gauge(title)}
			className={cn('w-full', className)}
		>
			{ZONES.map((zone) => (
				<path
					key={zone.from}
					d={arc(zone.from, zone.to)}
					fill="none"
					strokeWidth={9}
					strokeLinecap="round"
					className={cn(zone.tone, !proven && 'opacity-35')}
				/>
			))}
			<g
				className="transition-transform duration-500 ease-out motion-reduce:transition-none"
				style={{ transform: `rotate(${angle}deg)` }}
			>
				<path d="M-3 0 L0 -64 L3 0 Z" className="fill-foreground" />
			</g>
			<circle r={6} className="fill-foreground" />
			<text
				x={-RADIUS}
				y={20}
				textAnchor="middle"
				className="fill-muted-foreground text-[11px]"
			>
				{copy.down}
			</text>
			<text
				x={RADIUS}
				y={20}
				textAnchor="middle"
				className="fill-muted-foreground text-[11px]"
			>
				{copy.up}
			</text>
		</svg>
	)
}
