import {
	formatMoney,
	formatPercent,
	formatRatio,
	formatSigned,
	trend,
} from '../engine/format-stats'
import { balanceCurve, exposures, summarize } from '../engine/paper'
import { cn } from '$/cn'
import { useWorkbenchCopy } from '../locales'
import type { PaperAccount } from '../state/paper-schema'

const WIDTH = 400
const HEIGHT = 80

const Curve = ({ values }: { values: readonly number[] }) => {
	const low = Math.min(...values)
	const high = Math.max(...values)
	const span = high - low || 1
	const points = values
		.map((value, index) => {
			const x = values.length === 1 ? 0 : (index / (values.length - 1)) * WIDTH
			const y = HEIGHT - ((value - low) / span) * (HEIGHT - 8) - 4
			return `${x.toFixed(1)},${y.toFixed(1)}`
		})
		.join(' ')
	return (
		<svg viewBox={`0 0 ${String(WIDTH)} ${String(HEIGHT)}`} className="h-20 w-full" role="img">
			<polyline points={points} fill="none" stroke="var(--color-primary)" strokeWidth="2" />
		</svg>
	)
}

export const PaperPortfolio = ({
	account,
	prices,
}: {
	account: PaperAccount
	prices: ReadonlyMap<string, number>
}) => {
	const { paper: copy } = useWorkbenchCopy()
	const stats = summarize(account.history)
	const shares = exposures(account, prices)
	return (
		<div className="grid gap-4 p-3 md:grid-cols-3">
			<section>
				<h3 className="mb-1 text-xs text-muted-foreground">{copy.portfolio.allocation}</h3>
				{shares.length === 0 ? (
					<p className="text-sm text-muted-foreground">{copy.noPositions}</p>
				) : (
					<ul className="flex flex-col gap-1.5">
						{shares.map((item) => (
							<li key={item.instrumentId} className="text-sm">
								<div className="flex justify-between font-mono">
									<span>{item.symbol}</span>
									<span>{formatPercent(item.share, 1)}</span>
								</div>
								<div className="h-1.5 rounded bg-muted">
									<div
										className="h-full rounded bg-primary"
										style={{
											width: `${String(Math.round(item.share * 100))}%`,
										}}
									/>
								</div>
							</li>
						))}
					</ul>
				)}
			</section>
			<section>
				<h3 className="mb-1 text-xs text-muted-foreground">{copy.portfolio.balance}</h3>
				<Curve values={balanceCurve(account)} />
			</section>
			<section>
				<h3 className="mb-1 text-xs text-muted-foreground">{copy.portfolio.statistics}</h3>
				<dl className="grid grid-cols-2 gap-x-3 gap-y-1 font-mono text-sm">
					<dt className="text-muted-foreground">{copy.portfolio.trades}</dt>
					<dd>{stats.trades}</dd>
					<dt className="text-muted-foreground">{copy.portfolio.winRate}</dt>
					<dd>{formatPercent(stats.winRate / 100, 1)}</dd>
					<dt className="text-muted-foreground">{copy.portfolio.net}</dt>
					<dd className={cn(trend(stats.net))}>{formatSigned(stats.net)}</dd>
					<dt className="text-muted-foreground">{copy.portfolio.profitFactor}</dt>
					<dd>
						{stats.profitFactor === undefined ? '—' : formatRatio(stats.profitFactor)}
					</dd>
					<dt className="text-muted-foreground">{copy.portfolio.grossProfit}</dt>
					<dd>{formatMoney(stats.grossProfit)}</dd>
					<dt className="text-muted-foreground">{copy.portfolio.grossLoss}</dt>
					<dd>{formatMoney(stats.grossLoss)}</dd>
				</dl>
			</section>
		</div>
	)
}
