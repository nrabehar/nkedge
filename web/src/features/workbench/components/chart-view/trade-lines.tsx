import { IconX } from '@tabler/icons-react'
import { useEffect, useRef, useState } from 'react'
import type { RefObject } from 'react'

import { cn } from '$/cn'

import type { Gutter } from '../../chart/layer-types'
import type { WorkbenchLayer } from '../../chart/workbench-layer'
import { workbenchCopy } from '../../copy'
import { formatPrice, groupedNumber } from '../../engine/format'
import { formatSigned, trend } from '../../engine/format-stats'
import { unrealized } from '../../engine/paper'
import type { LevelKind } from '../../engine/paper-amend'
import type { PaperOrder, PaperPosition } from '../../state/paper-schema'

export type TradeBook = {
	positions: readonly PaperPosition[]
	orders: readonly PaperOrder[]
	last: number
	onClose: (id: string) => void
	onCancel: (id: string) => void
	onMove: (id: string, kind: LevelKind, value: number | undefined) => void
}

type Line = {
	key: string
	id: string
	kind: 'entry' | LevelKind
	price: number
	text: string
	result: number | undefined
	missing: readonly ('stop' | 'target')[]
}

const DEFAULT_DISTANCE = 60
const KEY_PIXELS = 2

const LINE_TONE = {
	entry: 'border-info',
	price: 'border-info',
	stop: 'border-down',
	target: 'border-up',
} as const

const formatQuantity = (value: number): string =>
	groupedNumber(value, Number.isInteger(value) || value >= 1000 ? 0 : value >= 10 ? 2 : 4)

const missingOf = (item: PaperPosition | PaperOrder) =>
	(['stop', 'target'] as const).filter((kind) => item[kind] === undefined)

const exitLines = (item: PaperPosition | PaperOrder, entry: number): Line[] =>
	(['stop', 'target'] as const).flatMap((kind) => {
		const price = item[kind]
		if (price === undefined) return []
		return [
			{
				key: `${item.id}:${kind}`,
				id: item.id,
				kind,
				price,
				text: workbenchCopy.tradeLines[kind],
				result: unrealized({ ...item, entry, openedAt: 0 }, price),
				missing: [],
			},
		]
	})

const linesOf = ({ positions, orders, last }: TradeBook): Line[] => {
	const copy = workbenchCopy.tradeLines
	return [
		...positions.flatMap((item) => [
			{
				key: `${item.id}:entry`,
				id: item.id,
				kind: 'entry' as const,
				price: item.entry,
				text: copy.position[item.side](formatQuantity(item.qty)),
				result: unrealized(item, last),
				missing: missingOf(item),
			},
			...exitLines(item, item.entry),
		]),
		...orders.flatMap((item) => [
			{
				key: `${item.id}:price`,
				id: item.id,
				kind: 'price' as const,
				price: item.price,
				text: copy.order[item.side](formatQuantity(item.qty)),
				result: undefined,
				missing: missingOf(item),
			},
			...exitLines(item, item.price),
		]),
	]
}

type Props = {
	layer: RefObject<WorkbenchLayer | null>
	book: TradeBook
	digits: number
	gutter: Gutter
}

export const TradeLines = ({ layer, book, digits, gutter }: Props) => {
	const copy = workbenchCopy.tradeLines
	const frame = useRef<HTMLDivElement>(null)
	const [drag, setDrag] = useState<{ key: string; price: number }>()
	const lines = linesOf(book).map((line) =>
		drag?.key === line.key ? { ...line, price: drag.price } : line,
	)

	useEffect(() => {
		const view = layer.current
		if (!view) return undefined
		let waiting = 0
		const place = () => {
			waiting = 0
			for (const row of frame.current?.querySelectorAll<HTMLElement>('[data-price]') ?? []) {
				const y = view.yOf(Number(row.dataset.price))
				row.style.visibility = y === undefined ? 'hidden' : 'visible'
				if (y !== undefined) row.style.transform = `translateY(${String(Math.round(y))}px)`
			}
		}
		const request = () => {
			if (waiting === 0) waiting = requestAnimationFrame(place)
		}
		place()
		const stop = view.onPaint(request)
		return () => {
			stop()
			cancelAnimationFrame(waiting)
		}
	})

	const priceAt = (event: React.PointerEvent): number | undefined => {
		const top = frame.current?.getBoundingClientRect().top ?? 0
		const price = layer.current?.priceAt(event.clientY - top)
		return price === undefined ? undefined : Number(price.toFixed(digits))
	}

	const shifted = (line: Line, pixels: number): number | undefined => {
		const y = layer.current?.yOf(line.price)
		const price = y === undefined ? undefined : layer.current?.priceAt(y + pixels)
		return price === undefined ? undefined : Number(price.toFixed(digits))
	}

	const addLevel = (line: Line, kind: 'stop' | 'target') => {
		const item =
			book.positions.find((entry) => entry.id === line.id) ??
			book.orders.find((entry) => entry.id === line.id)
		if (!item) return
		const below = (item.side === 'buy') === (kind === 'stop')
		const from = line.kind === 'entry' ? { ...line, price: book.last } : line
		const price = shifted(from, below ? DEFAULT_DISTANCE : -DEFAULT_DISTANCE)
		if (price !== undefined) book.onMove(line.id, kind, price)
	}

	const remove = (line: Line) => {
		if (line.kind === 'entry') book.onClose(line.id)
		else if (line.kind === 'price') book.onCancel(line.id)
		else book.onMove(line.id, line.kind, undefined)
	}

	return (
		<div
			ref={frame}
			className="pointer-events-none absolute top-0 left-0 z-20 overflow-hidden"
			style={{ right: gutter.right, bottom: gutter.bottom }}
		>
			{lines.map((line) => {
				const { kind } = line
				const movable = kind !== 'entry'
				const handlers = movable
					? {
							onPointerDown: (event: React.PointerEvent) => {
								if (event.button !== 0) return
								event.preventDefault()
								event.currentTarget.setPointerCapture(event.pointerId)
								setDrag({ key: line.key, price: line.price })
							},
							onPointerMove: (event: React.PointerEvent) => {
								const price = priceAt(event)
								if (drag?.key === line.key && price !== undefined)
									setDrag({ key: line.key, price })
							},
							onPointerUp: () => {
								if (drag?.key !== line.key) return
								setDrag(undefined)
								book.onMove(line.id, kind, drag.price)
							},
							onPointerCancel: () => setDrag(undefined),
						}
					: {}
				return (
					<div
						key={line.key}
						data-price={line.price}
						className="absolute inset-x-0 top-0 h-0"
					>
						<div
							{...handlers}
							className={cn(
								'absolute inset-x-0 -top-1 h-2 touch-none',
								movable && 'pointer-events-auto cursor-ns-resize',
							)}
						>
							<div
								className={cn(
									'mt-1 border-t',
									LINE_TONE[kind],
									kind !== 'entry' && 'border-dashed',
								)}
							/>
						</div>
						<div
							className={cn(
								'pointer-events-auto absolute right-2 flex h-6 -translate-y-1/2 items-stretch overflow-hidden rounded-[4px] border bg-popover text-xs whitespace-nowrap text-popover-foreground shadow-sm pointer-coarse:h-8',
								LINE_TONE[kind],
							)}
						>
							<button
								type="button"
								disabled={!movable}
								{...handlers}
								aria-label={copy.handle(line.text, formatPrice(line.price, digits))}
								title={movable ? copy.drag : undefined}
								onKeyDown={(event) => {
									const way = { ArrowUp: -1, ArrowDown: 1 }[event.key]
									if (!way || kind === 'entry') return
									event.preventDefault()
									event.stopPropagation()
									const price = shifted(line, way * KEY_PIXELS)
									if (price !== undefined) book.onMove(line.id, kind, price)
								}}
								className={cn(
									'flex touch-none items-center gap-2 px-2 outline-none focus-visible:bg-accent',
									movable && 'cursor-ns-resize',
								)}
							>
								{line.text}
								{line.result !== undefined && (
									<span
										className={cn('font-data tabular-nums', trend(line.result))}
									>
										{formatSigned(line.result)}
									</span>
								)}
								{drag?.key === line.key && (
									<span className="font-data tabular-nums">
										{formatPrice(line.price, digits)}
									</span>
								)}
							</button>
							{line.missing.map((level) => (
								<button
									key={level}
									type="button"
									aria-label={copy.addLabel[level]}
									title={copy.addLabel[level]}
									onClick={() => addLevel(line, level)}
									className="cursor-pointer border-l px-2 text-muted-foreground outline-none hover:bg-accent hover:text-accent-foreground focus-visible:bg-accent"
								>
									{copy.add[level]}
								</button>
							))}
							<button
								type="button"
								aria-label={copy.remove[kind]}
								title={copy.remove[kind]}
								onClick={() => remove(line)}
								className="flex cursor-pointer items-center border-l px-1.5 text-muted-foreground outline-none hover:bg-accent hover:text-accent-foreground focus-visible:bg-accent"
							>
								<IconX className="size-3.5" />
							</button>
						</div>
					</div>
				)
			})}
		</div>
	)
}
