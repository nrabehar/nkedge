import { Link } from '@tanstack/react-router'

import type { MarketRow } from '../api/schemas'
import { economyCopy } from '../economy-copy'
import { LeanArrow } from './market-facts'

const copy = economyCopy.pushes

export const EconomyNow = ({ markets }: { markets: readonly MarketRow[] }) => {
	const read = markets.filter((market) => market.advice?.economy)
	if (read.length === 0) return null
	const groups = (['up', 'down'] as const)
		.map((lean) => ({
			lean,
			rows: read.filter((market) => market.advice?.economy?.lean === lean),
		}))
		.filter(({ rows }) => rows.length > 0)
	const proven = read.some((market) => market.advice?.economy?.proven)
	return (
		<section
			aria-label={copy.title}
			className="flex flex-col gap-2 rounded-xl border bg-card px-5 py-4 text-sm"
		>
			<h2 className="text-base font-semibold">{copy.title}</h2>
			{groups.length === 0 && <p className="text-muted-foreground">{copy.none}</p>}
			{groups.map(({ lean, rows }) => (
				<p key={lean} className="grid grid-cols-[7rem_minmax(0,1fr)] gap-3">
					<span className="flex items-center gap-1 font-medium">
						<LeanArrow lean={lean} />
						{copy[lean]}
					</span>
					<span className="flex flex-wrap gap-x-3 gap-y-1">
						{rows.map((market) => (
							<Link
								key={market.id}
								to="/markets/$marketId"
								params={{ marketId: market.id }}
								className="rounded-sm underline-offset-4 outline-none hover:underline focus-visible:ring-2 focus-visible:ring-ring"
							>
								{market.name}
							</Link>
						))}
					</span>
				</p>
			))}
			{groups.length > 0 && !proven && (
				<p className="text-xs text-muted-foreground">{copy.unproven}</p>
			)}
		</section>
	)
}
