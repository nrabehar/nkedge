import { useQuery } from '@tanstack/react-query'

import { journalApi, type JournalTrade, type TradeCandle } from '../api/journal-api'
import { tradeWindows } from '../engine/trade-window'

const ENOUGH = 12

export const useTradeCandles = (trade: JournalTrade) =>
	useQuery({
		queryKey: ['journal', 'candles', trade.id, trade.entryAt, trade.exitAt],
		queryFn: async (): Promise<TradeCandle[]> => {
			for (const window of tradeWindows(trade.entryAt, trade.exitAt, Date.now())) {
				const { candles } = await journalApi.candles({
					instrument: trade.instrumentId ?? '',
					...window,
				})
				if (candles.length >= ENOUGH) return candles
			}
			return []
		},
		enabled: trade.instrumentId !== null,
		staleTime: 60_000,
		retry: false,
	})
