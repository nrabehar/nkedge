import { useState } from 'react'

import { useAdminCopy } from '../locales'
import { LibraryTab } from './library-tab'
import { SecretsTab } from './secrets-tab'
import { SourcesTab } from './sources-tab'
import { TargetsTab } from './targets-tab'

const TABS = ['sources', 'secrets', 'targets', 'library'] as const
type Tab = (typeof TABS)[number]

export const AdminPage = () => {
	const copy = useAdminCopy()
	const [tab, setTab] = useState<Tab>('sources')

	return (
		<div className="mx-auto flex max-w-6xl flex-col gap-4 px-4 py-6">
			<div className="flex items-start justify-between gap-4">
				<div>
					<h1 className="text-xl font-semibold tracking-tight">{copy.title}</h1>
					<p className="text-sm text-muted-foreground">{copy.description}</p>
				</div>
			</div>
			<div role="tablist" className="flex gap-1 border-b">
				{TABS.map((id) => (
					<button
						key={id}
						role="tab"
						type="button"
						aria-selected={tab === id}
						onClick={() => setTab(id)}
						className="-mb-px cursor-pointer border-b-2 border-transparent px-3 py-2 text-sm font-medium text-muted-foreground aria-selected:border-primary aria-selected:text-foreground"
					>
						{copy.tabs[id]}
					</button>
				))}
			</div>
			{tab === 'sources' && <SourcesTab />}
			{tab === 'secrets' && <SecretsTab />}
			{tab === 'targets' && <TargetsTab />}
			{tab === 'library' && <LibraryTab />}
		</div>
	)
}
