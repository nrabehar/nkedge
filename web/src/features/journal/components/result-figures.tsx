import { journalCopy } from '../copy'
import { formatMoney, formatShare, formatTimes, toneOf } from '../engine/format'
import type { ResultStats } from '../engine/results'
import { Figure } from './figure'

const copy = journalCopy.results

const whole = (share: number): string => formatShare(share * 100, 0)

const signedTimes = (value: number): string =>
	`${value < 0 ? '−' : '+'}${formatTimes(Math.abs(value))}`

export const ResultFigures = ({ stats, currency }: { stats: ResultStats; currency: string }) => {
	const money = (value: number, signed = true) => formatMoney(value, currency, { signed })
	return (
		<dl className="grid grid-cols-2 gap-x-8 gap-y-7 lg:grid-cols-3">
			<Figure
				label={copy.net}
				value={money(stats.net)}
				tone={toneOf(stats.net)}
				detail={stats.fees > 0 && copy.afterFees(money(stats.fees, false))}
			/>
			<Figure
				label={copy.expectancy}
				value={money(stats.expectancy)}
				tone={toneOf(stats.expectancy)}
				detail={
					<>
						{stats.averageR !== undefined && (
							<span>{copy.expectancyR(signedTimes(stats.averageR))}</span>
						)}
						{stats.expectancyRange && (
							<span>
								{copy.winRange(
									money(stats.expectancyRange[0]),
									money(stats.expectancyRange[1]),
								)}
							</span>
						)}
					</>
				}
			/>
			<Figure
				label={copy.winRate}
				value={whole(stats.winRate)}
				detail={copy.winRange(whole(stats.winRange[0]), whole(stats.winRange[1]))}
			/>
			<Figure
				label={copy.winLoss}
				value={
					<span className="flex flex-wrap gap-x-3 text-lg">
						<span className="text-up">{money(stats.averageWin)}</span>
						<span className="text-down">{money(stats.averageLoss)}</span>
					</span>
				}
				detail={
					stats.profitFactor !== undefined &&
					copy.profitFactor(formatTimes(stats.profitFactor))
				}
			/>
			<Figure
				label={copy.drawdown}
				value={money(-stats.maxDrawdown)}
				detail={stats.maxDrawdown > 0 && copy.ofPeak(formatShare(stats.maxDrawdownPercent))}
			/>
			<Figure
				label={copy.streak}
				value={stats.worstStreak}
				detail={copy.winStreak(stats.bestStreak)}
			/>
		</dl>
	)
}
