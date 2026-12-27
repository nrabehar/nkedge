import { IconCalendarEvent } from '@tabler/icons-react'
import { useEffect, useMemo, useState } from 'react'
import type { RefObject } from 'react'

import { cn } from '$/cn'

import type { Gutter } from '../../chart/layer-types'
import type { WorkbenchLayer } from '../../chart/workbench-layer'
import { workbenchCopy } from '../../copy'
import type { Bar } from '../../engine/bar'
import { newsMarks, placeMarks } from '../../engine/chart-news'
import type { NewsEvent, PlacedMark } from '../../engine/chart-news'
import { formatCrosshairTime } from '../../engine/time-format'
import type { TimeFormat } from '../../engine/time-format'

import { CARD_WIDTH, ChartCard } from './chart-card'
import { NewsList } from './news-list'

const MARK_GAP = 22
const EDGE = 8
const MAJOR = 3
const CARD_LIFT = 30

type Props = {
	layer: RefObject<WorkbenchLayer | null>
	news: readonly NewsEvent[]
	bars: readonly Bar[]
	step: number
	gutter: Gutter
	width: number
	format: TimeFormat
}

const importanceOf = (placed: PlacedMark): number =>
	Math.max(...placed.marks.map((mark) => mark.importance))

export const NewsStrip = ({ layer, news, bars, step, gutter, width, format }: Props) => {
	const copy = workbenchCopy.news
	const [placed, setPlaced] = useState<PlacedMark[]>([])
	const [openAt, setOpenAt] = useState<number>()
	const marks = useMemo(() => newsMarks(news, step), [news, step])
	const room = Math.max(0, width - gutter.right)

	useEffect(() => {
		const view = layer.current
		if (!view) return undefined
		let frame = 0
		const place = () => {
			frame = 0
			setPlaced(placeMarks(marks, view.xOf, room, MARK_GAP))
		}
		const request = () => {
			if (frame === 0) frame = requestAnimationFrame(place)
		}
		request()
		const stop = view.onView(request)
		return () => {
			stop()
			cancelAnimationFrame(frame)
		}
	}, [layer, marks, room, bars])

	useEffect(() => {
		if (openAt === undefined) return undefined
		const close = (event: PointerEvent) => {
			if (event.target instanceof Element && !event.target.closest('[data-news]'))
				setOpenAt(undefined)
		}
		window.addEventListener('pointerdown', close, true)
		return () => window.removeEventListener('pointerdown', close, true)
	}, [openAt])

	const now = Math.max((bars.at(-1)?.time ?? 0) + step, 0)
	const open = placed.find((item) => item.marks.some((mark) => mark.time === openAt))
	const first = open?.marks[0]
	return (
		<div data-news className="contents">
			{placed.map((item) => {
				const time = item.marks[0]?.time
				const events = item.marks.flatMap((mark) => mark.events)
				const major = importanceOf(item) >= MAJOR
				const active = item === open
				const label = copy.mark(events.length, events[0]?.title ?? '')
				return (
					<button
						key={time}
						type="button"
						aria-label={label}
						aria-expanded={active}
						title={label}
						onClick={() => setOpenAt(active ? undefined : time)}
						className={cn(
							'absolute z-10 flex size-[18px] -translate-x-1/2 cursor-pointer items-center justify-center rounded-full border bg-background font-data text-[9px] leading-none outline-none focus-visible:ring-2 focus-visible:ring-ring pointer-coarse:after:absolute pointer-coarse:after:-inset-3',
							major
								? 'border-warning text-warning'
								: 'border-muted-foreground/50 text-muted-foreground',
							active && 'ring-2 ring-ring',
						)}
						style={{ left: item.x, bottom: gutter.bottom + 4 }}
					>
						{events.length > 1 ? (
							events.length
						) : (
							<IconCalendarEvent className="size-2.5" />
						)}
					</button>
				)
			})}
			{open && first && (
				<ChartCard
					title={copy.title}
					detail={formatCrosshairTime(
						Date.parse(first.events[0]?.scheduledAt ?? '') / 1000 || first.time,
						format,
					)}
					style={{
						left: Math.max(
							EDGE,
							Math.min(open.x - CARD_WIDTH / 2, room - CARD_WIDTH - EDGE),
						),
						bottom: gutter.bottom + CARD_LIFT,
					}}
					onClose={() => setOpenAt(undefined)}
				>
					<NewsList events={open.marks.flatMap((mark) => mark.events)} now={now} />
				</ChartCard>
			)}
		</div>
	)
}
