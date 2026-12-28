import { IconExternalLink } from '@tabler/icons-react'

import { formatRelative } from '#/auth'
import { useNow } from '$/use-now'
import { Button } from '@ui/button'
import { PageLoading, PageNotice } from '@ui/page-layout'
import { Select } from '@ui/select'
import { Status } from '@ui/status'

import type { NewsItem } from '../api/economy-api'
import { economyCopy } from '../economy-copy'
import { toneOf } from '../engine/calendar'
import { placeOf } from '../engine/words'
import { useNews } from '../hooks/use-economy'
import { LeanArrow } from './market-facts'

const copy = economyCopy.news
const PLACES = ['USD', 'EUR', 'GBP', 'JPY', 'CHF', 'CAD', 'AUD', 'NZD'] as const
const LEANS = { firm: 'up', neutral: 'flat', soft: 'down' } as const

const Item = ({ item, now }: { item: NewsItem; now: number }) => {
	const tone = item.tone && toneOf(item.tone.score)
	return (
		<li className="flex flex-col gap-1 px-4 py-3">
			<a
				href={item.url}
				target="_blank"
				rel="noreferrer"
				title={copy.opens(item.source)}
				className="flex items-start gap-1.5 rounded-sm text-sm font-medium outline-none hover:underline focus-visible:ring-2 focus-visible:ring-ring"
			>
				<span className="min-w-0 text-pretty">{item.title}</span>
				<IconExternalLink
					aria-hidden="true"
					className="mt-0.5 size-3.5 shrink-0 text-muted-foreground"
				/>
			</a>
			<p className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-muted-foreground">
				<span>{placeOf(item.subject)}</span>
				<span>{formatRelative(new Date(item.publishedAt), now)}</span>
				{tone && (
					<span
						title={copy.toneHint}
						className="inline-flex items-center gap-1 text-foreground"
					>
						{tone !== 'neutral' && (
							<LeanArrow lean={LEANS[tone]} className="size-3.5" />
						)}
						{copy.tones[tone]}
					</span>
				)}
			</p>
		</li>
	)
}

export const NewsTab = ({
	place,
	onPlace,
}: {
	place: string | undefined
	onPlace: (place: string | undefined) => void
}) => {
	const now = useNow(60_000)
	const news = useNews(place)
	const items = news.data?.pages.flat() ?? []
	return (
		<div className="flex flex-col gap-4">
			<div className="flex flex-wrap items-center justify-between gap-3">
				<p className="text-sm text-muted-foreground">
					{copy.hint} {copy.toneHint}
				</p>
				<Select
					aria-label={economyCopy.place.label}
					value={place ?? ''}
					onValueChange={(value) => onPlace(value || undefined)}
					className="w-44"
				>
					<option value="">{economyCopy.place.all}</option>
					{PLACES.map((code) => (
						<option key={code} value={code}>
							{placeOf(code)}
						</option>
					))}
				</Select>
			</div>
			{news.isPending && <PageLoading />}
			{news.isError && items.length === 0 && (
				<div className="flex items-center gap-3">
					<Status level="critical">{economyCopy.newsFailed}</Status>
					<Button size="sm" variant="outline" onClick={() => void news.refetch()}>
						{economyCopy.retry}
					</Button>
				</div>
			)}
			{news.isSuccess && items.length === 0 && (
				<PageNotice title={copy.empty.title}>{copy.empty.text}</PageNotice>
			)}
			{items.length > 0 && (
				<ul className="divide-y rounded-xl border bg-card">
					{items.map((item) => (
						<Item key={item.id} item={item} now={now} />
					))}
				</ul>
			)}
			{news.hasNextPage && (
				<Button
					variant="outline"
					className="self-center"
					disabled={news.isFetchingNextPage}
					onClick={() => void news.fetchNextPage()}
				>
					{copy.more}
				</Button>
			)}
		</div>
	)
}
