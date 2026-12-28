import { useState } from 'react'

import { toast } from '@ui/toast-manager'

import { workbenchCopy } from '../copy'
import { cancel, close, open, place, reconfigure } from '../engine/paper'
import type { Prices, Rejection } from '../engine/paper'
import { amend } from '../engine/paper-amend'
import type { LevelKind } from '../engine/paper-amend'
import { newAccount } from '../state/paper-schema'
import type { PaperAccount, PaperSettings, Side } from '../state/paper-schema'
import { workbenchStore } from '../state/workbench-store'

import type { ChartData } from './use-chart-data'

export type Ticket = {
	side: Side
	qty: number
	kind: 'market' | 'limit' | 'stop'
	price: number | undefined
	stop: number | undefined
	target: number | undefined
}

export type PaperBook = {
	replaying: boolean
	account: PaperAccount
	prices: Prices
	now: () => number
	read: () => PaperAccount
	write: (account: PaperAccount) => void
}

export const liveBook = (account: PaperAccount, prices: Prices): PaperBook => ({
	replaying: false,
	account,
	prices,
	now: () => Math.floor(Date.now() / 1000),
	read: () => workbenchStore.get().paper,
	write: (paper) => workbenchStore.update((state) => ({ ...state, paper })),
})

export const usePaperActions = (
	data: ChartData,
	instrumentId: string | undefined,
	book: PaperBook,
) => {
	const [rejection, setRejection] = useState<Rejection>()
	const { prices } = book

	const keep = (result: PaperAccount | Rejection): Rejection | undefined => {
		if (typeof result === 'string') return result
		book.write(result)
		return undefined
	}

	const submit = (ticket: Ticket): boolean => {
		const symbol = data.symbol
		const last = prices.get(instrumentId ?? '') ?? data.bars.at(-1)?.close
		if (!instrumentId || !symbol || last === undefined) return false
		const request = {
			id: crypto.randomUUID(),
			instrumentId,
			symbol,
			side: ticket.side,
			qty: ticket.qty,
			stop: ticket.stop,
			target: ticket.target,
		}
		const now = book.now()
		const failure = keep(
			ticket.kind === 'market'
				? open(book.read(), request, last, now, prices)
				: place(book.read(), request, ticket.kind, ticket.price ?? 0, now),
		)
		setRejection(failure)
		return failure === undefined
	}

	const closePosition = (id: string) => {
		const account = book.read()
		const target = account.positions.find((item) => item.id === id)
		if (!target) return
		book.write(close(account, id, prices.get(target.instrumentId) ?? target.entry, book.now()))
	}

	const move = (id: string, kind: LevelKind, value: number | undefined) => {
		const failure = keep(amend(book.read(), id, kind, value, prices))
		if (failure) toast.error(workbenchCopy.paper.rejections[failure])
	}

	return {
		account: book.account,
		prices,
		replaying: book.replaying,
		rejection,
		submit,
		closePosition,
		cancelOrder: (id: string) => book.write(cancel(book.read(), id)),
		move,
		configure: (settings: PaperSettings) => book.write(reconfigure(book.read(), settings)),
		reset: () => book.write(newAccount(book.read().settings)),
	}
}

export type PaperActions = ReturnType<typeof usePaperActions>
