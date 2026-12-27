import { useState } from 'react'

import { accountAt, advanceBook, startBook, writeBook } from '../engine/replay-book'
import type { ReplayBook } from '../engine/replay-book'
import type { PaperSettings } from '../state/paper-schema'

import type { ChartData } from './use-chart-data'
import type { PaperBook } from './use-paper-actions'

export const useReplayBook = (
	{ replay, bars }: ChartData,
	instrumentId: string | undefined,
	settings: PaperSettings,
): PaperBook | undefined => {
	const [book, setBook] = useState<ReplayBook>()
	const cursor = replay.state.active ? replay.state.cursor : undefined

	if (cursor === undefined || instrumentId === undefined) {
		if (book) setBook(undefined)
		return undefined
	}
	if (!book || book.market !== instrumentId) {
		const next = startBook(instrumentId, cursor, settings)
		setBook(next)
		return undefined
	}
	if (cursor > book.seen) {
		setBook(advanceBook(book, replay.view, cursor))
		return undefined
	}
	const last = bars.at(-1)?.close
	const account = accountAt(book, cursor)
	return {
		replaying: true,
		account,
		prices: new Map(last === undefined ? [] : [[instrumentId, last]]),
		now: () => cursor,
		read: () => account,
		write: (next) => setBook(writeBook(book, cursor, next)),
	}
}
