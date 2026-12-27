import { IconSearch } from '@tabler/icons-react'
import { useEffect, useRef, useState } from 'react'

import { Button } from '@ui/button'
import { Input } from '@ui/input'
import { Select } from '@ui/select'

import { journalCopy } from '../copy'
import {
	isFiltering,
	NO_FILTER,
	OUTCOMES,
	SIDES,
	SOURCES,
	STATUSES,
	type JournalSearch,
	type SearchPatch,
} from '../engine/page-search'
import { useJournalTags } from '../hooks/use-journal'

const copy = journalCopy.trades

type TradeFiltersProps = {
	search: JournalSearch
	onChange: (patch: SearchPatch) => void
}

const pick = <Value extends string>(options: readonly Value[], value: string): Value | undefined =>
	options.find((option) => option === value)

const SEARCH_DELAY_MS = 300

const SearchBox = ({ value, onChange }: { value: string; onChange: (text: string) => void }) => (
	<div className="relative w-full sm:w-64">
		<IconSearch
			aria-hidden="true"
			className="pointer-events-none absolute top-1/2 left-2.5 size-4 -translate-y-1/2 text-muted-foreground"
		/>
		<Input
			type="search"
			aria-label={copy.search}
			placeholder={copy.search}
			value={value}
			maxLength={100}
			className="pl-8"
			onChange={(event) => onChange(event.target.value)}
		/>
	</div>
)

export const TradeFilterBar = ({ search, onChange }: TradeFiltersProps) => {
	const tags = useJournalTags()
	const [text, setText] = useState(search.q ?? '')
	const timer = useRef<number>(undefined)
	const type = (value: string) => {
		setText(value)
		window.clearTimeout(timer.current)
		timer.current = window.setTimeout(
			() => onChange({ q: value.trim() || undefined }),
			SEARCH_DELAY_MS,
		)
	}
	useEffect(() => () => window.clearTimeout(timer.current), [])
	return (
		<search
			aria-label={copy.filters}
			className="grid grid-cols-2 items-center gap-2 sm:flex sm:flex-wrap"
		>
			<div className="col-span-2">
				<SearchBox value={text} onChange={type} />
			</div>
			<Select
				aria-label={copy.allResults}
				value={search.outcome ?? ''}
				className="sm:w-40"
				onValueChange={(value) => onChange({ outcome: pick(OUTCOMES, value) })}
			>
				<option value="">{copy.allResults}</option>
				{OUTCOMES.map((outcome) => (
					<option key={outcome} value={outcome}>
						{copy[outcome]}
					</option>
				))}
			</Select>
			<Select
				aria-label={copy.allStates}
				value={search.status ?? ''}
				className="sm:w-40"
				onValueChange={(value) => onChange({ status: pick(STATUSES, value) })}
			>
				<option value="">{copy.allStates}</option>
				{STATUSES.map((status) => (
					<option key={status} value={status}>
						{copy[status]}
					</option>
				))}
			</Select>
			<Select
				aria-label={copy.allSides}
				value={search.side ?? ''}
				className="sm:w-32"
				onValueChange={(value) => onChange({ side: pick(SIDES, value) })}
			>
				<option value="">{copy.allSides}</option>
				{SIDES.map((side) => (
					<option key={side} value={side}>
						{journalCopy.side[side]}
					</option>
				))}
			</Select>
			<Select
				aria-label={copy.allSources}
				value={search.source ?? ''}
				className="sm:w-36"
				onValueChange={(value) => onChange({ source: pick(SOURCES, value) })}
			>
				<option value="">{copy.allSources}</option>
				{SOURCES.map((source) => (
					<option key={source} value={source}>
						{journalCopy.source[source]}
					</option>
				))}
			</Select>
			{tags.data && tags.data.length > 0 && (
				<Select
					aria-label={copy.allTags}
					value={search.tag ?? ''}
					className="sm:w-32"
					onValueChange={(value) => onChange({ tag: value || undefined })}
				>
					<option value="">{copy.allTags}</option>
					{tags.data.map((tag) => (
						<option key={tag} value={tag}>
							{tag}
						</option>
					))}
				</Select>
			)}
			{isFiltering(search) && (
				<Button
					size="sm"
					variant="ghost"
					onClick={() => {
						window.clearTimeout(timer.current)
						setText('')
						onChange(NO_FILTER)
					}}
				>
					{copy.clear}
				</Button>
			)}
		</search>
	)
}
