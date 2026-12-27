import { PageSection } from '@ui/page-layout'
import { Segmented } from '@ui/segmented'

import { fundamentalsCopy } from '../copy'
import { DATA_VIEWS, type DataView } from '../engine/data-filters'
import type { PageSearch, SearchPatch } from '../engine/page-search'
import { useSources } from '../hooks/use-fundamentals'
import { DataFiltersBar } from './data-filters-bar'
import { DocumentsList } from './documents-list'
import { ReleasesTable } from './releases-table'
import { SeriesBrowser } from './series-browser'

const copy = fundamentalsCopy.data

type DataSectionProps = { search: PageSearch; onChange: (patch: SearchPatch) => void }

export const DataSection = ({ search, onChange }: DataSectionProps) => {
	const sources = useSources()
	const text = search.q ?? ''
	return (
		<PageSection title={fundamentalsCopy.page.tabs.data}>
			<div className="flex flex-col gap-4">
				<Segmented<DataView>
					label={fundamentalsCopy.page.tabs.data}
					className="self-start"
					value={search.view}
					options={DATA_VIEWS.map((value) => ({ value, label: copy.views[value] }))}
					onChange={(view) => onChange({ view, series: undefined, doc: undefined })}
				/>
				<DataFiltersBar
					sources={sources.data ?? []}
					source={search.source}
					search={text}
					onSource={(source) => onChange({ source, series: undefined })}
					onSearch={(q) => onChange({ q: q === '' ? undefined : q })}
				/>
				{search.view === 'releases' && (
					<ReleasesTable source={search.source} search={text} />
				)}
				{search.view === 'series' && (
					<SeriesBrowser
						source={search.source}
						search={text}
						selected={search.series}
						onSelect={(series) => onChange({ series })}
					/>
				)}
				{search.view === 'documents' && (
					<DocumentsList
						source={search.source}
						search={text}
						open={search.doc}
						onOpen={(doc) => onChange({ doc })}
					/>
				)}
			</div>
		</PageSection>
	)
}
