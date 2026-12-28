import {
	IconCoffee,
	IconCoin,
	IconCurrencyBitcoin,
	IconCurrencyEthereum,
	IconDroplet,
	IconFlame,
	IconStack2,
	IconWheat,
} from '@tabler/icons-react'
import { useState } from 'react'

import { cn } from '$/cn'
import { iconFor } from '$/instrument-icon'
import type { IconSubject, InstrumentGlyph } from '$/instrument-icon'

const GLYPHS: Readonly<Record<InstrumentGlyph, typeof IconCoin>> = {
	bitcoin: IconCurrencyBitcoin,
	ethereum: IconCurrencyEthereum,
	coin: IconCoin,
	metal: IconStack2,
	oil: IconDroplet,
	gas: IconFlame,
	grain: IconWheat,
	coffee: IconCoffee,
}

type FallbackProps = { label: string; glyph?: InstrumentGlyph | undefined; className: string }

const Fallback = ({ label, glyph, className }: FallbackProps) => {
	const Glyph = glyph && GLYPHS[glyph]
	return (
		<span
			aria-hidden="true"
			className={cn(
				'inline-flex shrink-0 items-center justify-center rounded-full bg-muted text-[0.55rem] font-semibold text-muted-foreground',
				className,
			)}
		>
			{Glyph ? <Glyph className="size-2/3" /> : label.slice(0, 2).toUpperCase()}
		</span>
	)
}

const Picture = ({
	sources,
	label,
	glyph,
	className,
}: {
	sources: readonly string[]
	label: string
	glyph?: InstrumentGlyph | undefined
	className: string
}) => {
	const [failed, setFailed] = useState(0)
	const source = sources[failed]
	if (!source) return <Fallback label={label} glyph={glyph} className={className} />
	return (
		<img
			src={source}
			alt=""
			loading="lazy"
			referrerPolicy="no-referrer"
			className={cn('shrink-0 rounded-full bg-muted object-cover', className)}
			onError={() => setFailed(failed + 1)}
		/>
	)
}

export const InstrumentIcon = ({
	instrument,
	className = 'size-5',
}: {
	instrument: IconSubject
	className?: string
}) => {
	const spec = iconFor(instrument)
	if (spec.kind === 'none')
		return <Fallback label={spec.label} glyph={spec.glyph} className={className} />
	if (spec.kind === 'single') {
		return (
			<Picture
				sources={spec.sources}
				label={spec.label}
				glyph={spec.glyph}
				className={className}
			/>
		)
	}
	return (
		<span className={cn('relative inline-flex shrink-0', className)}>
			<Picture sources={spec.base} label={spec.label} className="size-full" />
			<Picture
				sources={spec.quote}
				label={spec.label}
				className="absolute -right-1 -bottom-1 size-1/2 ring-1 ring-background"
			/>
		</span>
	)
}
