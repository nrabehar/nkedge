import { Link } from '@tanstack/react-router'

import { PageHeader, pageTab, PageTabs } from '@ui/page-layout'

import { economyCopy as copy } from '../economy-copy'
import { ECONOMY_TABS, type EconomySearch } from '../engine/calendar'
import { CalendarTab } from './calendar-tab'
import { GuideTab } from './guide-tab'
import { NewsTab } from './news-tab'
import { ReleaseDialog } from './release-dialog'

export const EconomyPage = ({
	search,
	onSearch,
}: {
	search: EconomySearch
	onSearch: (patch: EconomySearch) => void
}) => {
	const tab = search.tab ?? 'calendar'
	return (
		<div className="flex flex-col gap-6">
			<PageHeader title={copy.title} description={copy.description} />
			<PageTabs label={copy.tabs.label}>
				{ECONOMY_TABS.map((item) => (
					<Link
						key={item}
						to="/economy"
						search={{ ...search, tab: item === 'calendar' ? undefined : item }}
						aria-current={item === tab ? 'page' : undefined}
						className={pageTab(item === tab)}
					>
						{copy.tabs[item]}
					</Link>
				))}
			</PageTabs>
			{tab === 'calendar' && <CalendarTab search={search} onSearch={onSearch} />}
			{tab === 'news' && (
				<NewsTab place={search.place} onPlace={(place) => onSearch({ place })} />
			)}
			{tab === 'guide' && <GuideTab />}
			{search.release && (
				<ReleaseDialog
					key={search.release}
					id={search.release}
					onClose={() => onSearch({ release: undefined })}
				/>
			)}
		</div>
	)
}
