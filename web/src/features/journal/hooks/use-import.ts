import { useQuery, useQueryClient } from '@tanstack/react-query'
import { useState } from 'react'

import { toast } from '@ui/toast-manager'

import { journalApi, type ImportedTrade } from '../api/journal-api'
import { journalCopy } from '../copy'
import { journalError, journalKeys } from './use-journal'

const CHUNK = 200

const chunksOf = (trades: readonly ImportedTrade[]): ImportedTrade[][] =>
	Array.from({ length: Math.ceil(trades.length / CHUNK) }, (_, index) =>
		trades.slice(index * CHUNK, (index + 1) * CHUNK),
	)

export type ImportCheck = { fresh: number; duplicates: number; unmatched: string[] }

export const useImportCheck = (accountId: string, trades: readonly ImportedTrade[], key: string) =>
	useQuery({
		queryKey: ['journal', 'import-check', accountId, key],
		queryFn: async (): Promise<ImportCheck> => {
			const check = { fresh: 0, duplicates: 0 }
			const unmatched = new Set<string>()
			for (const chunk of chunksOf(trades)) {
				const { rows } = await journalApi.importTrades(accountId, chunk, true)
				rows.forEach((row, index) => {
					if (row.status === 'new') check.fresh += 1
					else check.duplicates += 1
					const symbol = chunk[index]?.symbol
					if (row.instrument === null && symbol) unmatched.add(symbol)
				})
			}
			return { ...check, unmatched: [...unmatched] }
		},
		enabled: accountId !== '' && trades.length > 0,
		gcTime: 0,
		retry: false,
	})

export const useImportTrades = (onDone: () => void) => {
	const client = useQueryClient()
	const [progress, setProgress] = useState<number>()
	const run = async (accountId: string, trades: readonly ImportedTrade[]) => {
		let created = 0
		let sent = 0
		setProgress(0)
		try {
			for (const chunk of chunksOf(trades)) {
				created += (await journalApi.importTrades(accountId, chunk, false)).created
				sent += chunk.length
				setProgress(sent)
			}
			toast.success(journalCopy.importer.done(created))
			onDone()
		} catch (error) {
			toast.error(journalError(error))
		} finally {
			setProgress(undefined)
			await client.invalidateQueries({ queryKey: journalKeys.root })
		}
	}
	return { progress, run }
}
