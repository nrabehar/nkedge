import { Link } from '@tanstack/react-router'

import { cn } from '$/cn'

import type { MarketLink } from '../api/schemas'
import { marketsCopy } from '../copy'
import type { MarketsSearch } from '../engine/market-list'
import { closenessOf } from '../engine/words'
import { linkText } from './link-map'

export const MarketLinks = ({
	links,
	days,
	search,
}: {
	links: readonly MarketLink[]
	days: number
	search: MarketsSearch
}) => {
	const copy = marketsCopy.detail
	if (links.length === 0) return <p className="text-muted-foreground">{copy.noLinks}</p>
	return (
		<div className="flex flex-col gap-3">
			<p className="text-sm text-muted-foreground">{copy.linksHint(days)}</p>
			<ul className="flex flex-col gap-1">
				{links.slice(0, 8).map((link) => (
					<li
						key={link.id}
						className="grid grid-cols-[7rem_minmax(0,1fr)_3rem] items-center gap-3 text-sm"
						title={marketsCopy.closeness[closenessOf(link.value)]}
					>
						<Link
							to="/markets/$marketId"
							params={{ marketId: link.id }}
							search={search}
							className="truncate rounded-sm outline-none hover:underline focus-visible:ring-2 focus-visible:ring-ring"
						>
							{link.name}
						</Link>
						<span aria-hidden="true" className="relative h-2">
							<span className="absolute inset-y-[-0.3rem] left-1/2 w-px bg-border" />
							<span
								className={cn(
									'absolute inset-y-0',
									link.value >= 0
										? 'left-1/2 rounded-r-[4px] bg-up'
										: 'right-1/2 rounded-l-[4px] bg-down',
								)}
								style={{ width: `${Math.abs(link.value) * 50}%` }}
							/>
						</span>
						<span className="text-right font-data tabular-nums">
							{linkText(link.value)}
						</span>
					</li>
				))}
			</ul>
		</div>
	)
}
