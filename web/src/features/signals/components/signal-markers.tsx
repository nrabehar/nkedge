import type { Signal } from '../api/signals-api'
import { signalsCopy as copy } from '../copy'

const marker = 'font-data text-[9px] tracking-[0.1em] uppercase'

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
	</>
)
