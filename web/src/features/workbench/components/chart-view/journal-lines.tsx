import { IconPencil } from '@tabler/icons-react'
import type { RefObject } from 'react'

import type { JournalPosition } from '#/journal'
import { cn } from '$/cn'

import type { Gutter } from '../../chart/layer-types'
import type { WorkbenchLayer } from '../../chart/workbench-layer'
import { workbenchCopy } from '../../copy'
import { displayLocale } from '../../engine/format'
import { formatSigned, trend } from '../../engine/format-stats'

import { PriceLines } from './price-lines'
import type { PriceLine } from './price-lines'

export type JournalBook = {
	positions: readonly JournalPosition[]
	onOpen: (id: string) => void
	onMove: (id: string, kind: 'stop' | 'target', value: number | null) => void
}

type Props = {
	layer: RefObject<WorkbenchLayer | null>
	book: JournalBook
	digits: number
	gutter: Gutter
}

const Result = ({ value, currency }: { value: number | null; currency: string }) =>
	value === null ? null : (
		<span className={cn('font-data tabular-nums', trend(value))}>
			{formatSigned(value)} {currency}
		</span>
	)

const sizeText = (value: number): string =>
	value.toLocaleString(displayLocale(), { maximumFractionDigits: 4 })

export const JournalLines = ({ layer, book, digits, gutter }: Props) => {
	const copy = workbenchCopy.journalLines
	const lines = book.positions.flatMap((item): PriceLine[] => {
		const text = copy.position[item.side](sizeText(item.remaining))
		const results = { stop: item.stopResult, target: item.targetResult }
		const levels = (['stop', 'target'] as const).flatMap((kind): PriceLine[] => {
			const price = item[kind]
			if (price === null) return []
			return [
				{
					key: `${item.id}:${kind}`,
					price,
					tone: kind === 'stop' ? 'border-down' : 'border-up',
					name: (at) => copy.handle(copy[kind], at),
					hint: copy.drag,
					removeLabel: copy.remove[kind],
					onRemove: () => book.onMove(item.id, kind, null),
					onMove: (next) => book.onMove(item.id, kind, next),
					label: (
						<>
							{copy[kind]}
							<Result value={results[kind]} currency={item.currency} />
						</>
					),
				},
			]
		})
		return [
			{
				key: `${item.id}:entry`,
				price: item.entryPrice,
				tone: 'border-foreground',
				name: (at) => copy.handle(text, at),
				hint: copy.open,
				label: (
					<>
						{text}
						<Result value={item.openResult} currency={item.currency} />
					</>
				),
				actions: (
					<button
						type="button"
						aria-label={copy.open}
						title={copy.open}
						onClick={() => book.onOpen(item.id)}
						className="flex cursor-pointer items-center border-l px-2 text-muted-foreground outline-none hover:bg-accent hover:text-accent-foreground focus-visible:bg-accent [&_svg]:size-3.5"
					>
						<IconPencil />
					</button>
				),
			},
			...levels,
		]
	})
	return <PriceLines layer={layer} lines={lines} digits={digits} gutter={gutter} />
}
