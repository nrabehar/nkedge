import { Link } from '@tanstack/react-router'

import { PageHeader, PageTabs, pageTab } from '@ui/page-layout'
import { StatusMark } from '@ui/status'

import { signalsCopy } from '../copy'
import { SIGNAL_TABS, type SignalTab } from '../engine/page-tab'
import { groupCounts } from '../engine/track-group'
import { useSignalStream } from '../hooks/use-signal-stream'
import { useTracks } from '../hooks/use-signals'
import { EngineReadoutBand } from './engine-readout'
import { ModelsSection } from './models-section'
import { SettingsSection } from './settings-section'
import { StreamBeacon } from './stream-beacon'
import { TracksSection } from './tracks-section'

const copy = signalsCopy.page

export const SignalsPage = ({ tab }: { tab: SignalTab }) => {
	const stream = useSignalStream()
	const tracks = useTracks()
	const attention = groupCounts(tracks.data ?? []).attention
	return (
		<>
			<PageHeader
				title={copy.title}
				description={copy.description}
				meta={stream === 'retrying' && <StreamBeacon state={stream} />}
			/>
			<PageTabs label={copy.title}>
				{SIGNAL_TABS.map((item) => (
					<Link
						key={item}
						to="/admin/signals"
						search={{ tab: item }}
						aria-current={item === tab ? 'page' : undefined}
						className={pageTab(item === tab)}
					>
						{copy.tabs[item]}
						{item === 'tracks' && attention > 0 && (
							<span className="inline-flex items-center gap-1 text-xs text-warning tabular-nums">
								<StatusMark level="warning" />
								{attention}
								<span className="sr-only">
									{signalsCopy.tracks.filters.attention}
								</span>
							</span>
						)}
					</Link>
				))}
			</PageTabs>
			{tab === 'models' && <ModelsSection />}
			{tab === 'tracks' && (
				<>
					<EngineReadoutBand />
					<TracksSection />
				</>
			)}
			{tab === 'rules' && <SettingsSection />}
		</>
	)
}
