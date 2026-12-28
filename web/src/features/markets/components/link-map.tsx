import { Link } from '@tanstack/react-router'

import { cn } from '$/cn'

import type { Comparison } from '../api/schemas'
import { marketsCopy } from '../copy'
import { closenessOf } from '../engine/words'
import { Hint } from './hint'

const copy = marketsCopy.compare
const MAX_TINT = 60

export const linkTint = (value: number): string => {
	const tone = value >= 0 ? 'var(--up)' : 'var(--down)'
	return `color-mix(in oklab, ${tone} ${Math.round(Math.abs(value) * MAX_TINT)}%, var(--card))`
}

export const linkText = (value: number): string =>
	`${value < 0 ? '−' : ''}${Math.abs(value).toFixed(2)}`

const Legend = () => (
	<div className="flex items-center gap-2 text-xs text-muted-foreground">
		<span>{copy.opposite}</span>
		<span aria-hidden="true" className="flex gap-0.5">
			{[-1, -0.6, -0.3, 0, 0.3, 0.6, 1].map((value) => (
				<span
					key={value}
					className="h-3 w-5 rounded-[2px] border border-border/50"
					style={{ backgroundColor: linkTint(value) }}
				/>
			))}
		</span>
		<span>{copy.same}</span>
	</div>
)

export const LinkMap = ({ comparison }: { comparison: Comparison }) => {
	const { markets, pairs, linkDays } = comparison
	if (markets.length < 2) return <p className="text-muted-foreground">{copy.empty}</p>
	const values = new Map(
		pairs.flatMap((pair) => [
			[`${pair.a}|${pair.b}`, pair] as const,
			[`${pair.b}|${pair.a}`, pair] as const,
		]),
	)
	return (
		<div className="flex flex-col gap-3">
			<div className="flex flex-wrap items-end justify-between gap-3">
				<p className="max-w-2xl text-sm text-pretty text-muted-foreground">
					{copy.linksHint(linkDays)}
				</p>
				<Legend />
			</div>
			<div className="overflow-x-auto rounded-xl border bg-card p-3">
				<table className="w-full min-w-3xl table-fixed border-separate border-spacing-0.5">
					<thead>
						<tr>
							<td className="sticky left-0 z-10 w-24 bg-card" />
							{markets.map((market) => (
								<th
									key={market.id}
									scope="col"
									className="px-0.5 pb-1 text-center text-xs font-medium text-muted-foreground"
								>
									{market.symbol}
								</th>
							))}
						</tr>
					</thead>
					<tbody>
						{markets.map((row) => (
							<tr key={row.id}>
								<th
									scope="row"
									className="sticky left-0 z-10 bg-card pr-2 text-left text-xs font-medium"
								>
									<Link
										to="/markets/$marketId"
										params={{ marketId: row.id }}
										search={{ tab: 'compare' }}
										className="rounded-sm outline-none hover:underline focus-visible:ring-2 focus-visible:ring-ring"
									>
										{row.symbol}
									</Link>
								</th>
								{markets.map((column) => {
									const pair = values.get(`${row.id}|${column.id}`)
									if (!pair)
										return (
											<td
												key={column.id}
												className={cn(
													'h-8 rounded-sm text-center text-xs text-muted-foreground',
													row.id === column.id && 'bg-muted/50',
												)}
											>
												{row.id === column.id ? '' : '–'}
											</td>
										)
									const text = copy.cell(
										row.name,
										column.name,
										marketsCopy.closeness[closenessOf(pair.value)],
										pair.days,
									)
									return (
										<Hint key={column.id} text={text}>
											<td
												className="h-8 rounded-sm text-center font-data text-xs tabular-nums hover:outline-2 hover:outline-ring"
												style={{ backgroundColor: linkTint(pair.value) }}
											>
												{linkText(pair.value)}
											</td>
										</Hint>
									)
								})}
							</tr>
						))}
					</tbody>
				</table>
			</div>
		</div>
	)
}
