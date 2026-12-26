import { PageHeader } from '@ui/page-layout'

import { signalsCopy as copy } from '../copy'
import { useSignalStream } from '../hooks/use-signal-stream'
import { EngineReadoutBand } from './engine-readout'
import { ModelsSection } from './models-section'
import { SettingsSection } from './settings-section'
import { StreamBeacon } from './stream-beacon'
import { TracksSection } from './tracks-section'

export const SignalsPage = () => {
	const stream = useSignalStream()
	return (
		<>
			<PageHeader
				title={copy.page.title}
				description={copy.page.description}
				meta={<StreamBeacon state={stream} />}
			/>
			<EngineReadoutBand />
			<ModelsSection />
			<TracksSection />
			<SettingsSection />
		</>
	)
}
