import type { RefObject } from 'react'

import { cn } from '$/cn'

import type { Gutter } from '../../chart/layer-types'
import type { WorkbenchLayer } from '../../chart/workbench-layer'
import { workbenchCopy } from '../../copy'
import { groupedNumber } from '../../engine/format'
import { formatSigned, trend } from '../../engine/format-stats'
import { unrealized } from '../../engine/paper'
import type { LevelKind } from '../../engine/paper-amend'
import type { PaperOrder, PaperPosition } from '../../state/paper-schema'

import { PriceLines, shiftedPrice } from './price-lines'
import type { PriceLine } from './price-lines'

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

	const addLevel = (line: Line, kind: 'stop' | 'target') => {
		const item =
			book.positions.find((entry) => entry.id === line.id) ??
			book.orders.find((entry) => entry.id === line.id)
		if (!item) return
		const below = (item.side === 'buy') === (kind === 'stop')
		const from = line.kind === 'entry' ? book.last : line.price
		const distance = below ? DEFAULT_DISTANCE : -DEFAULT_DISTANCE
		const price = shiftedPrice(layer.current, from, distance, digits)
		if (price !== undefined) book.onMove(line.id, kind, price)
	}

	const remove = (line: Line) => {
		if (line.kind === 'entry') book.onClose(line.id)
		else if (line.kind === 'price') book.onCancel(line.id)
		else book.onMove(line.id, line.kind, undefined)
	}

	const lines = linesOf(book).map((line): PriceLine => {
		const { kind, result } = line
		return {
			key: line.key,
			price: line.price,
			tone: LINE_TONE[kind],
			name: (price) => copy.handle(line.text, price),
			hint: copy.drag,
			removeLabel: copy.remove[kind],
			onRemove: () => remove(line),
			onMove: kind === 'entry' ? undefined : (price) => book.onMove(line.id, kind, price),
			label: (
				<>
					{line.text}
					{result !== undefined && (
						<span className={cn('font-data tabular-nums', trend(result))}>
							{formatSigned(result)}
						</span>
					)}
				</>
			),
			actions: line.missing.map((level) => (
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
			)),
		}
	})

	return <PriceLines layer={layer} lines={lines} digits={digits} gutter={gutter} />
}
