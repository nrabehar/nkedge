import { useMutation } from '@tanstack/react-query'

import { toast } from '@ui/toast-manager'

import { journalApi, type JournalTrade, type TradeFilters } from '../api/journal-api'
import { journalCopy } from '../copy'
import { tradesToCsv } from '../engine/export-csv'
import { dayKey } from '../engine/results'
import { journalError } from './use-journal'

const CHUNK = 500

const readAll = async (filters: TradeFilters): Promise<JournalTrade[]> => {
	const trades: JournalTrade[] = []
	for (let page = 1; ; page += 1) {
		const part = await journalApi.trades(filters, page, CHUNK)
		trades.push(...part.trades)
		if (part.trades.length === 0 || trades.length >= part.total) return trades
	}
}

const download = (text: string, name: string) => {
	const url = URL.createObjectURL(new Blob([text], { type: 'text/csv;charset=utf-8' }))
	const link = document.createElement('a')
	link.href = url
	link.download = name
	link.click()
	window.setTimeout(() => URL.revokeObjectURL(url), 10_000)
}

export const useExportTrades = () =>
	useMutation({
		mutationFn: readAll,
		onSuccess: (trades) => {
			download(tradesToCsv(trades), `nkedge-journal-${dayKey(new Date())}.csv`)
			toast.success(journalCopy.trades.exported(trades.length))
		},
		onError: (error) => toast.error(journalError(error)),
	})
