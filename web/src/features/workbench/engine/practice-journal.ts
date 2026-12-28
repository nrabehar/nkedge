import type { ChartJournal } from '#/journal'

import type { PaperAccount, PaperPosition, PaperTrade } from '../state/paper-schema'

const MOST_TRADES = 500

const iso = (seconds: number): string => new Date(seconds * 1000).toISOString()

const opened = (item: PaperPosition | PaperTrade) => ({
	externalId: item.id,
	instrumentId: item.instrumentId,
	symbol: item.symbol,
	side: item.side === 'buy' ? ('long' as const) : ('short' as const),
	size: item.qty,
	entryAt: iso(item.openedAt),
	entryPrice: item.entry,
})

export const practiceJournal = ({
	settings,
	positions,
	history,
}: Pick<PaperAccount, 'settings' | 'positions' | 'history'>): ChartJournal => ({
	currency: settings.currency,
	startingBalance: settings.initial,
	trades: [
		...history.map((item) => ({
			...opened(item),
			fees: item.commission,
			exit: {
				at: iso(item.closedAt),
				price: item.exit,
				reason: item.reason,
				result: item.pnl,
			},
		})),
		...positions.map((item) => ({
			...opened(item),
			stop: item.stop ?? null,
			target: item.target ?? null,
			exit: null,
		})),
	].slice(-MOST_TRADES),
})
