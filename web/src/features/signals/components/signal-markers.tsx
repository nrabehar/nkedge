import { formatDecimal } from '$/format-decimal'

import type { FundamentalVerdict, Signal } from '../api/signals-api'
import { signalsCopy as copy } from '../copy'

const marker = 'font-data text-[9px] tracking-[0.1em] uppercase'

const MacroMarker = ({ verdict }: { verdict: FundamentalVerdict }) => {
	const size =
		verdict.sizeFactor === null
			? ''
			: ` · ${copy.macro.size(formatDecimal(String(verdict.sizeFactor), { maximumFractionDigits: 2 }))}`
	if (verdict.blocked) {
		const label = verdict.reason === 'blackout' ? copy.macro.blackout : copy.macro.held
		const detail = verdict.blackout ? ` · ${verdict.blackout.title}` : ''
		return (
			<span className={`${marker} text-warning`} title={`${copy.macro.heldHint}${detail}`}>
				{label}
			</span>
		)
	}
	if (verdict.alignment === 'aligned')
		return (
			<span className={`${marker} text-up`} title={`${copy.macro.alignedHint}${size}`}>
				{copy.macro.aligned}
			</span>
		)
	if (verdict.alignment === 'against')
		return (
			<span className={`${marker} text-down`} title={`${copy.macro.againstHint}${size}`}>
				{copy.macro.against}
			</span>
		)
	return null
}

export const SignalMarkers = ({ signal }: { signal: Signal }) => (
	<>
		{signal.late && (
			<span className={`${marker} text-warning`} title={copy.lateHint}>
				{copy.late}
			</span>
		)}
		{signal.revisedAt && (
			<span className={`${marker} text-info`} title={copy.revisedHint}>
				{copy.revised}
			</span>
		)}
		{signal.fundamentals && <MacroMarker verdict={signal.fundamentals} />}
	</>
)
