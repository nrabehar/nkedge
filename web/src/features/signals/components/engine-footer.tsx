import { Link } from '@tanstack/react-router'

import { signalsCopy as copy } from '../copy'
import { trustState, type TrustState } from '../engine/trust-state'
import { useTracks } from '../hooks/use-signals'

const footerText = (state: TrustState): string => {
	if (state.kind === 'proven') return copy.panel.trust.proven(state.proven)
	if (state.kind === 'testing') return copy.panel.trust.testing(state.done, state.total)
	if (state.kind === 'trial') return copy.panel.trust.trial(state.trial)
	return copy.panel.trust.none
}

export const EngineFooter = () => {
	const tracks = useTracks()
	if (!tracks.data) return null
	return (
		<footer className="flex items-baseline justify-between gap-3 border-t px-3 py-2.5 text-xs">
			<span className="min-w-0 text-pretty text-muted-foreground">
				{footerText(trustState(tracks.data))}
			</span>
			<Link
				to="/signals"
				className="shrink-0 rounded-sm font-medium underline-offset-4 outline-none hover:underline focus-visible:ring-2 focus-visible:ring-ring"
			>
				{copy.panel.results}
			</Link>
		</footer>
	)
}
