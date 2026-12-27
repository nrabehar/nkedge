import { useMemo } from 'react'

import type { ChartSpot, Gutter } from '../../chart/layer-types'
import { workbenchCopy } from '../../copy'
import type { Bar } from '../../engine/bar'
import { barStory } from '../../engine/bar-story'
import type { BarStory } from '../../engine/bar-story'
import { newsBetween } from '../../engine/chart-news'
import type { NewsEvent } from '../../engine/chart-news'
import { groupedNumber } from '../../engine/format'

import { CARD_WIDTH, ChartCard } from './chart-card'
import { NewsList } from './news-list'

const EDGE = 8
const BESIDE = 20
const TOP = 48
const BUSY = 1.5
const QUIET = 0.5

const times = (value: number): string => groupedNumber(value, 1)
const percent = (value: number): string => `${groupedNumber(Math.abs(value), 2)}%`

const storyLines = (story: BarStory): string[] => {
	const copy = workbenchCopy.story
	const { size, timesUsual = 0, volumeTimes, gapPercent, rejected, since } = story
	return [
		copy.move[story.direction](percent(story.percent)),
		size && copy.size[size](times(timesUsual)),
		volumeTimes !== undefined && volumeTimes >= BUSY && copy.busy(times(volumeTimes)),
		volumeTimes !== undefined && volumeTimes <= QUIET && copy.quiet,
		gapPercent !== undefined && copy.gap[gapPercent > 0 ? 'up' : 'down'](percent(gapPercent)),
		story.brokeAbove !== undefined && copy.highest(story.brokeAbove),
		story.brokeBelow !== undefined && copy.lowest(story.brokeBelow),
		rejected && copy.rejected[rejected],
		since && copy.since[since.percent >= 0 ? 'up' : 'down'](percent(since.percent), since.bars),
	].filter((line): line is string => typeof line === 'string')
}

type Props = {
	spot: ChartSpot
	bars: readonly Bar[]
	step: number
	news: readonly NewsEvent[] | undefined
	timeText: string
	width: number
	gutter: Gutter
	onClose: () => void
}

export const StoryCard = ({ spot, bars, step, news, timeText, width, gutter, onClose }: Props) => {
	const copy = workbenchCopy.story
	const story = useMemo(() => barStory(bars, spot.time), [bars, spot.time])
	const until = useMemo(
		() => bars.find((bar) => bar.time > spot.time)?.time ?? spot.time + step,
		[bars, spot.time, step],
	)
	if (!story) return null
	const events = news && newsBetween(news, spot.time, Math.min(until, spot.time + step))
	const room = width - gutter.right
	const left = spot.x > room / 2 ? spot.x - BESIDE - CARD_WIDTH : spot.x + BESIDE
	return (
		<ChartCard
			title={copy.title}
			detail={timeText}
			style={{
				left: Math.max(EDGE, Math.min(left, room - CARD_WIDTH - EDGE)),
				top: TOP,
			}}
			onClose={onClose}
		>
			<ul className="flex flex-col gap-1.5 px-3 py-2.5">
				{storyLines(story).map((line) => (
					<li key={line} className="text-pretty">
						{line}
					</li>
				))}
			</ul>
			{events && (
				<div className="border-t">
					<h4 className="px-3 pt-2 text-xs font-medium text-muted-foreground">
						{copy.news}
					</h4>
					{events.length > 0 ? (
						<NewsList events={events} now={(bars.at(-1)?.time ?? 0) + step} />
					) : (
						<p className="px-3 pt-1 pb-2.5 text-muted-foreground">{copy.noNews}</p>
					)}
				</div>
			)}
		</ChartCard>
	)
}
