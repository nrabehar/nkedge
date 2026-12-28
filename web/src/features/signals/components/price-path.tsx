import type { Signal, SignalDetail } from '../api/signals-api'
import { signalsCopy } from '../copy'
import { formatLevel } from '../engine/signal-format'

const copy = signalsCopy.detail

type PricePathProps = { signal: Signal; path: NonNullable<SignalDetail['path']> }

export const PricePath = ({ signal, path }: PricePathProps) => {
	const levels = [
		{ key: 'target', label: copy.target, price: signal.target, tone: 'text-up' },
		{ key: 'entry', label: copy.entry, price: signal.entryPrice, tone: 'text-foreground' },
		{ key: 'stop', label: copy.stop, price: signal.stop, tone: 'text-down' },
	].flatMap((level) => (level.price === null ? [] : [{ ...level, price: level.price }]))
	if (path.prices.length < 2) return null
	const all = [...path.prices.map((point) => point.price), ...levels.map((level) => level.price)]
	const high = Math.max(...all)
	const span = high - Math.min(...all) || 1
	const place = (price: number): number => 6 + ((high - price) / span) * 88
	const line = path.prices
		.map(
			({ price }, index) =>
				`${index === 0 ? 'M' : 'L'}${((index / (path.prices.length - 1)) * 100).toFixed(2)} ${place(price).toFixed(2)}`,
		)
		.join(' ')
	return (
		<div role="img" aria-label={copy.pathLabel} className="relative h-44">
			<svg
				aria-hidden="true"
				viewBox="0 0 100 100"
				preserveAspectRatio="none"
				className="absolute inset-y-0 left-0 h-full w-[calc(100%-8.5rem)]"
			>
				{levels.map(({ key, price, tone }) => (
					<line
						key={key}
						x1={0}
						x2={100}
						y1={place(price)}
						y2={place(price)}
						stroke="currentColor"
						strokeDasharray={key === 'entry' ? undefined : '4 3'}
						vectorEffect="non-scaling-stroke"
						className={tone}
						opacity={0.6}
					/>
				))}
				<path
					d={line}
					fill="none"
					stroke="currentColor"
					strokeWidth={2}
					strokeLinejoin="round"
					vectorEffect="non-scaling-stroke"
				/>
			</svg>
			{levels.map(({ key, label, price, tone }) => (
				<span
					key={key}
					className={`absolute right-0 flex w-32 -translate-y-1/2 justify-between text-xs ${tone}`}
					style={{ top: `${place(price)}%` }}
				>
					<span>{label}</span>
					<span className="font-data">{formatLevel(price, signal.entryPrice)}</span>
				</span>
			))}
		</div>
	)
}
