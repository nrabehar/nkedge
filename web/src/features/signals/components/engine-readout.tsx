import { formatDecimal } from '$/format-decimal'

import { signalsCopy } from '../copy'
import { engineReadout } from '../engine/engine-readout'
import { useTracks } from '../hooks/use-signals'

const Figure = ({ label, value, note }: { label: string; value: string; note?: string }) => (
	<div className="flex min-w-32 flex-col gap-1 border-l pl-4 first:border-l-0 first:pl-0">
		<dt className="text-xs text-muted-foreground">{label}</dt>
		<dd className="font-data text-3xl leading-none font-light tracking-tight tabular-nums">
			{value}
		</dd>
		{note && <dd className="text-xs text-muted-foreground">{note}</dd>}
	</div>
)

export const EngineReadoutBand = () => {
	const copy = signalsCopy.readout
	const tracks = useTracks()
	if (!tracks.data?.length) return null
	const readout = engineReadout(tracks.data)
	const rate =
		readout.winRate === undefined
			? signalsCopy.none
			: `${formatDecimal(String(readout.winRate * 100), { maximumFractionDigits: 0 })}%`
	return (
		<dl className="flex flex-wrap gap-x-8 gap-y-5">
			<Figure
				label={copy.live}
				value={String(readout.live)}
				note={copy.markets(readout.markets)}
			/>
			<Figure label={copy.trial} value={String(readout.trial)} />
			<Figure label={copy.testing} value={String(readout.testing)} />
			<Figure label={copy.closed} value={String(readout.closed)} />
			<Figure label={copy.winRate} value={rate} />
		</dl>
	)
}
