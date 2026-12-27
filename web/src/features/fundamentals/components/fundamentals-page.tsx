import { Link } from '@tanstack/react-router'

import { PageHeader, PageTabs, pageTab } from '@ui/page-layout'
import { StatusMark } from '@ui/status'

import { fundamentalsCopy } from '../copy'
import { PAGE_TABS, type PageSearch, type PageTab, type SearchPatch } from '../engine/page-search'
import { useSources } from '../hooks/use-fundamentals'
import { DataSection } from './data-section'
import { SettingsSection } from './settings-section'
import { SourcesSection } from './sources-section'
import { StorageSection } from './storage-section'
import { ValidationSection } from './validation-section'

const copy = fundamentalsCopy.page

const TabLink = ({ tab, current, badge }: { tab: PageTab; current: PageTab; badge: number }) => (
	<Link
		to="/admin/fundamentals"
		search={{ tab }}
		aria-current={tab === current ? 'page' : undefined}
		className={pageTab(tab === current)}
	>
		{copy.tabs[tab]}
		{badge > 0 && (
			<span className="inline-flex items-center gap-1 text-xs text-destructive tabular-nums">
				<StatusMark level="critical" />
				<span className="sr-only">{copy.failing(badge)}</span>
				<span aria-hidden>{badge}</span>
			</span>
		)}
	</Link>
)

type FundamentalsPageProps = { search: PageSearch; onChange: (patch: SearchPatch) => void }

export const FundamentalsPage = ({ search, onChange }: FundamentalsPageProps) => {
	const sources = useSources()
	const failing = (sources.data ?? []).filter((source) => source.status === 'failing').length
	return (
		<>
			<PageHeader title={copy.title} description={copy.description} />
			<PageTabs label={copy.title}>
				{PAGE_TABS.map((tab) => (
					<TabLink
						key={tab}
						tab={tab}
						current={search.tab}
						badge={tab === 'sources' ? failing : 0}
					/>
				))}
			</PageTabs>
			{search.tab === 'sources' && <SourcesSection />}
			{search.tab === 'data' && <DataSection search={search} onChange={onChange} />}
			{search.tab === 'bias' && (
				<>
					<ValidationSection />
					<SettingsSection />
				</>
			)}
			{search.tab === 'storage' && <StorageSection />}
		</>
	)
}
