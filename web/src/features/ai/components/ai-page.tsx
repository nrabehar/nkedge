import { PageHeader } from '@ui/page-layout'

import { aiCopy } from '../copy'
import { ProvidersSection } from './providers-section'
import { UsageSection } from './usage-section'

export const AiPage = () => (
	<>
		<PageHeader title={aiCopy.page.title} description={aiCopy.page.description} />
		<ProvidersSection />
		<UsageSection />
	</>
)
