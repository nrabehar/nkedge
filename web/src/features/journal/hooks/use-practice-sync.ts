import { useMutation, useQueryClient } from '@tanstack/react-query'
import { useEffect, useRef } from 'react'

import { useCan } from '#/auth'

import { journalApi, type ChartJournal } from '../api/journal-api'
import { journalKeys } from './use-journal'

const SETTLE_MS = 3000

export const usePracticeSync = (practice: ChartJournal | undefined): void => {
	const client = useQueryClient()
	const allowed = useCan('use_journal')
	const { mutate } = useMutation({
		mutationFn: journalApi.syncChart,
		retry: 2,
		onSuccess: () => client.invalidateQueries({ queryKey: journalKeys.root }),
	})
	const sent = useRef<string>(undefined)
	const text = practice && practice.trades.length > 0 ? JSON.stringify(practice) : undefined

	useEffect(() => {
		if (!allowed || !practice || text === undefined || text === sent.current) return undefined
		const timer = setTimeout(() => {
			sent.current = text
			mutate(practice)
		}, SETTLE_MS)
		return () => clearTimeout(timer)
	}, [allowed, practice, text, mutate])
}
