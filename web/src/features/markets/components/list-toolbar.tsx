import { IconSearch, IconSortAscending, IconSortDescending } from '@tabler/icons-react'

import { Button } from '@ui/button'
import { Input } from '@ui/input'
import { Segmented } from '@ui/segmented'
import { Select } from '@ui/select'

import { LAYOUTS, PERIODS, SORTS, type ViewQuery } from '../api/schemas'
import { marketsCopy as copy } from '../copy'

export const ListToolbar = ({
	query,
	text,
	searchable,
	choosesLayout,
	seesEconomy,
	onChange,
	onText,
}: {
	query: ViewQuery
	text: string
	searchable: boolean
	choosesLayout: boolean
	seesEconomy: boolean
	onChange: (patch: Partial<ViewQuery>) => void
	onText: (text: string) => void
}) => {
	const order = query.descending ? copy.descending : copy.ascending
	return (
		<div className="flex flex-wrap items-center gap-3">
			{searchable && (
				<div className="relative min-w-40 flex-1 sm:max-w-60">
					<IconSearch
						aria-hidden="true"
						className="pointer-events-none absolute top-1/2 left-2.5 size-4 -translate-y-1/2 text-muted-foreground"
					/>
					<Input
						type="search"
						aria-label={copy.search}
						placeholder={copy.search}
						value={text}
						onChange={(event) => onText(event.target.value)}
						className="pl-8"
					/>
				</div>
			)}
			<div className="no-scrollbar max-w-full overflow-x-auto">
				<Segmented
					label={copy.period}
					value={query.period}
					options={PERIODS.map((value) => ({ value, label: copy.periods[value] }))}
					onChange={(period) => onChange({ period })}
					className="min-w-max"
				/>
			</div>
			<div className="flex items-center gap-1 sm:ml-auto">
				<Select
					aria-label={copy.sort}
					value={query.sort}
					onValueChange={(value) => {
						const sort = SORTS.find((item) => item === value)
						if (sort) onChange({ sort })
					}}
					className="w-44"
				>
					{SORTS.filter((sort) => seesEconomy || sort !== 'release').map((sort) => (
						<option key={sort} value={sort}>
							{copy.sorts[sort]}
						</option>
					))}
				</Select>
				<Button
					variant="ghost"
					size="icon"
					aria-label={order}
					title={order}
					onClick={() => onChange({ descending: !query.descending })}
				>
					{query.descending ? <IconSortDescending /> : <IconSortAscending />}
				</Button>
			</div>
			{choosesLayout && (
				<Segmented
					label={copy.layout.label}
					value={query.layout}
					options={LAYOUTS.map((value) => ({ value, label: copy.layout[value] }))}
					onChange={(layout) => onChange({ layout })}
				/>
			)}
		</div>
	)
}
