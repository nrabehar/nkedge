import { useCan } from '#/auth'

import type { JournalPosition } from '../api/journal-api'
import { useJournalAccounts, useJournalPositions } from './use-journal'

const NONE: readonly JournalPosition[] = []

export const useChartPositions = (instrumentId: string | undefined): readonly JournalPosition[] => {
	const accounts = useJournalAccounts().data
	const positions = useJournalPositions().data
	if (!accounts || !positions || instrumentId === undefined) return NONE
	const copied = new Set(
		accounts.filter((account) => account.origin === 'chart').map((account) => account.id),
	)
	return positions.filter(
		(item) => item.instrumentId === instrumentId && !copied.has(item.accountId),
	)
}

export const useCanJournal = (): boolean => useCan('use_journal')
