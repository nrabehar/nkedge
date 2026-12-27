import { IconSearch } from '@tabler/icons-react'
import type { ReactNode } from 'react'

import { Input } from '@ui/input'
import { Select } from '@ui/select'

import type { MacroSource } from '../api/fundamentals-api'
import { fundamentalsCopy } from '../copy'

const copy = fundamentalsCopy.data
const ALL = 'all'

type DataFiltersBarProps = {
	sources: readonly MacroSource[]
	source: string | undefined
	search: string
	onSource: (source: string | undefined) => void
	onSearch: (search: string) => void
	children?: ReactNode
}

export const DataFiltersBar = ({
	sources,
	source,
	search,
	onSource,
	onSearch,
	children,
}: DataFiltersBarProps) => (
	<div className="flex flex-wrap items-end gap-3">
		<label className="flex w-56 flex-col gap-1.5 text-xs text-muted-foreground">
			{copy.source}
			<Select
				value={source ?? ALL}
				onValueChange={(value) => onSource(value === ALL ? undefined : value)}
			>
				<option value={ALL}>{copy.allSources}</option>
				{sources.map((item) => (
					<option key={item.id} value={item.id}>
						{item.name}
					</option>
				))}
			</Select>
		</label>
		<label className="flex w-64 flex-col gap-1.5 text-xs text-muted-foreground">
			{copy.search}
			<span className="relative">
				<IconSearch
					aria-hidden
					className="pointer-events-none absolute top-1/2 left-2.5 size-3.5 -translate-y-1/2"
				/>
				<Input
					type="search"
					value={search}
					className="pl-8"
					onChange={(event) => onSearch(event.target.value)}
				/>
			</span>
		</label>
		{children}
	</div>
)
