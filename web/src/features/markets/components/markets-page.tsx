import { Link } from '@tanstack/react-router'

import { formatRelative, useCan } from '#/auth'
import { useNow } from '$/use-now'
import { Button } from '@ui/button'
import { PageHeader, PageLoading, PageNotice, pageTab, PageTabs } from '@ui/page-layout'
import { Status } from '@ui/status'

import { marketsCopy as copy } from '../copy'
import { MARKET_TABS, queryOf, type MarketsSearch } from '../engine/market-list'
import { useBoard, useViews } from '../hooks/use-markets'
import { CompareTab } from './compare-tab'
import { MarketList } from './market-list'
import { MarketSettingsButton } from './settings-dialog'

const Empty = () => {
	const canCollect = useCan('manage_sources')
	return (
		<PageNotice
			title={copy.empty.title}
			action={
				canCollect && (
					<Button asChild>
						<Link to="/admin/sources">{copy.empty.action}</Link>
					</Button>
				)
			}
		>
			{copy.empty.text}
		</PageNotice>
	)
}

export const MarketsPage = ({
	search,
	onSearch,
}: {
	search: MarketsSearch
	onSearch: (next: MarketsSearch) => void
}) => {
	const now = useNow(30_000)
	const views = useViews()
	const tab = search.tab ?? 'list'
	const { period } = queryOf(
		search,
		views.data?.find((view) => view.id === search.view),
	)
	const board = useBoard(period)
	const { data } = board
	const waiting = data?.markets.some((row) => row.metrics === null)

	return (
		<div className="flex flex-col gap-6">
			<PageHeader
				title={copy.title}
				description={copy.description}
				meta={
					data?.computedAt && (
						<span>{copy.updated(formatRelative(new Date(data.computedAt), now))}</span>
					)
				}
				actions={<MarketSettingsButton />}
			/>
			<PageTabs label={copy.tabs.label}>
				{MARKET_TABS.map((item) => (
					<Link
						key={item}
						to="/markets"
						search={{ ...search, tab: item === 'list' ? undefined : item }}
						aria-current={item === tab ? 'page' : undefined}
						className={pageTab(item === tab)}
					>
						{copy.tabs[item]}
					</Link>
				))}
			</PageTabs>
			{board.isPending && <PageLoading />}
			{board.isError && !data && (
				<div className="flex items-center gap-3">
					<Status level="critical">{copy.failed}</Status>
					<Button size="sm" variant="outline" onClick={() => void board.refetch()}>
						{copy.retry}
					</Button>
				</div>
			)}
			{data?.markets.length === 0 && <Empty />}
			{data && data.markets.length > 0 && (
				<>
					{waiting && <Status level="busy">{copy.preparingAll}</Status>}
					{tab === 'compare' ? (
						<CompareTab
							period={period}
							onPeriod={(next) => onSearch({ ...search, period: next })}
						/>
					) : (
						<MarketList
							board={data}
							views={views.data ?? []}
							search={search}
							onSearch={onSearch}
						/>
					)}
				</>
			)}
		</div>
	)
}
