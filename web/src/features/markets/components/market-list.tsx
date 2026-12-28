import { useState } from 'react'

import { frameName } from '#/analysis'
import { useCan } from '#/auth'
import { PAGE_ROWS, showsFilters } from '$/listing'
import { SMALL_SCREEN } from '$/small-screen'
import { useMediaQuery } from '$/use-media-query'
import { useNow } from '$/use-now'
import { Button } from '@ui/button'
import { PageLoading, PageNotice } from '@ui/page-layout'
import { Status } from '@ui/status'

import type { Board, View, ViewQuery } from '../api/schemas'
import { marketsCopy as copy } from '../copy'
import type { Choices } from '../engine/condition-fields'
import {
	arrange,
	isEdited,
	queryOf,
	withoutOverrides,
	type MarketsSearch,
} from '../engine/market-list'
import { typeName } from '../engine/words'
import { useLivePrices } from '../hooks/use-live-prices'
import { useScan } from '../hooks/use-markets'
import { ListToolbar } from './list-toolbar'
import { MarketTable } from './market-table'
import { MarketTiles } from './market-tiles'
import { ScanSummary } from './scan-summary'
import { ViewBar } from './view-bar'
import { ViewDialog } from './view-dialog'

const choicesOf = (board: Board): Choices => {
	const frames = new Set(
		board.markets.flatMap((row) => row.advice?.frames.map((frame) => frame.resolution) ?? []),
	)
	const types = new Set(board.markets.map((row) => row.type))
	return {
		frames: [...frames].map((value) => ({ value, label: frameName(value) })),
		types: [...types].map((value) => ({ value, label: typeName(value) })),
	}
}

export const MarketList = ({
	board,
	views,
	search,
	onSearch,
}: {
	board: Board
	views: readonly View[]
	search: MarketsSearch
	onSearch: (next: MarketsSearch) => void
}) => {
	const now = useNow(30_000)
	const small = useMediaQuery(SMALL_SCREEN)
	const seesEconomy = useCan('use_fundamentals')
	const [editing, setEditing] = useState<View | 'new'>()
	const [all, setAll] = useState(false)

	const view = views.find((item) => item.id === search.view)
	const query = queryOf(search, view)
	const text = search.q ?? ''
	const scanning = query.conditions.length > 0
	const scan = useScan(query, scanning)
	const matches = new Set(scan.data?.matches)
	const kept = scanning ? board.markets.filter((row) => matches.has(row.id)) : board.markets
	const rows = arrange(kept, query, text)
	const shown = all ? rows : rows.slice(0, PAGE_ROWS)
	const { prices } = useLivePrices(shown.map((row) => row.id))
	const unknown = scanning
		? board.markets.filter((row) => scan.data?.unknown.includes(row.id))
		: []

	const patch = (changes: Partial<ViewQuery>) => onSearch({ ...search, ...changes })
	const Rows = query.layout === 'tiles' || small ? MarketTiles : undefined
	const shared = {
		rows: shown,
		period: query.period,
		prices,
		now,
		seesEconomy,
		search,
	}

	return (
		<div className="flex flex-col gap-4">
			<ViewBar
				views={views.filter(
					(item) =>
						seesEconomy ||
						!item.query.conditions.some(
							({ kind }) => kind === 'economy' || kind === 'release',
						),
				)}
				total={board.markets.length}
				selected={view?.id}
				onSelect={(id) => onSearch({ tab: search.tab, view: id })}
				onCreate={() => setEditing('new')}
			/>
			<ScanSummary
				view={view}
				query={query}
				edited={isEdited(query, view)}
				onEdit={() => setEditing(view && view.name !== null ? view : 'new')}
				onReset={() => onSearch(withoutOverrides(search))}
				onRemoved={() => onSearch({})}
			/>
			<ListToolbar
				query={query}
				text={text}
				searchable={showsFilters(board.markets.length, text !== '')}
				choosesLayout={!small}
				seesEconomy={seesEconomy}
				onChange={patch}
				onText={(q) => onSearch({ ...search, q: q === '' ? undefined : q })}
			/>
			{scanning && scan.isPending && <PageLoading />}
			{scanning && scan.isError && !scan.data && (
				<div className="flex items-center gap-3">
					<Status level="critical">{copy.scan.failed}</Status>
					<Button size="sm" variant="outline" onClick={() => void scan.refetch()}>
						{copy.retry}
					</Button>
				</div>
			)}
			{rows.length === 0 && !(scanning && !scan.data) && (
				<PageNotice
					title={text ? copy.scan.notFound : copy.scan.none.title}
					action={
						<Button size="sm" variant="outline" onClick={() => onSearch({})}>
							{copy.scan.clear}
						</Button>
					}
				>
					{text ? '' : copy.scan.none.text}
				</PageNotice>
			)}
			{rows.length > 0 &&
				(Rows ? (
					<Rows {...shared} />
				) : (
					<MarketTable
						{...shared}
						sort={query.sort}
						descending={query.descending}
						onSort={(sort) =>
							patch(
								sort === query.sort
									? { descending: !query.descending }
									: {
											sort,
											descending: sort === 'change' || sort === 'volatility',
										},
							)
						}
					/>
				))}
			{rows.length > shown.length && (
				<Button variant="outline" className="self-center" onClick={() => setAll(true)}>
					{copy.showAll(rows.length)}
				</Button>
			)}
			{unknown.length > 0 && (
				<p className="text-sm text-muted-foreground">
					{copy.scan.unknown(unknown.map((row) => row.name).join(', '))}
				</p>
			)}
			{editing && (
				<ViewDialog
					view={editing === 'new' ? undefined : editing}
					query={query}
					choices={choicesOf(board)}
					onSaved={(id) => {
						setEditing(undefined)
						onSearch({ view: id })
					}}
					onPreview={(chosen) => {
						setEditing(undefined)
						onSearch({ ...search, ...chosen })
					}}
					onClose={() => setEditing(undefined)}
				/>
			)}
		</div>
	)
}
