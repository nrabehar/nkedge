import { PageHeader } from '@ui/page-layout'

import { fundamentalsCopy } from '../copy'
import { ProvidersSection } from './providers-section'
import { SettingsSection } from './settings-section'
import { SourcesSection } from './sources-section'
import { ValidationSection } from './validation-section'

export const FundamentalsPage = () => (
	<>
		<PageHeader
			title={fundamentalsCopy.page.title}
			description={fundamentalsCopy.page.description}
		/>
		<SourcesSection />
		<ValidationSection />
		<SettingsSection />
		<ProvidersSection />
	</>
)
