import { signalsCopy as copy } from '../copy'
import { useTracks } from '../hooks/use-signals'

export const EngineFooter = () => {
	const tracks = useTracks()
	const live = (tracks.data ?? []).filter((track) => track.status === 'live')
	const markets = new Set(live.map((track) => track.instrumentId)).size
	return (
		<footer className="border-t px-3 py-2 font-data text-[10px] text-muted-foreground tabular-nums">
			{live.length > 0 ? copy.panel.watching(live.length, markets) : copy.panel.idle}
		</footer>
	)
}
