import { useState } from 'react'

import { cancel, close, open, place, reconfigure } from '../engine/paper'
import type { Prices, Rejection } from '../engine/paper'
import { newAccount } from '../state/paper-schema'
import type { PaperSettings, Side } from '../state/paper-schema'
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

const cancelOrder = (id: string) =>
	workbenchStore.update((state) => ({ ...state, paper: cancel(state.paper, id) }))

const configure = (settings: PaperSettings) =>
	workbenchStore.update((state) => ({ ...state, paper: reconfigure(state.paper, settings) }))

const reset = () =>
	workbenchStore.update((state) => ({ ...state, paper: newAccount(state.paper.settings) }))

export const usePaperActions = (
	data: ChartData,
	instrumentId: string | undefined,
	prices: Prices,
) => {
	const [rejection, setRejection] = useState<Rejection>()

	const submit = (ticket: Ticket) => {
		const symbol = data.symbol
		const last = prices.get(instrumentId ?? '') ?? data.bars.at(-1)?.close
		if (!instrumentId || !symbol || last === undefined) return
		const now = Math.floor(Date.now() / 1000)
		const request = {
			id: crypto.randomUUID(),
			instrumentId,
			symbol,
			side: ticket.side,
			qty: ticket.qty,
			stop: ticket.stop,
			target: ticket.target,
		}
		let failure: Rejection | undefined
		workbenchStore.update((state) => {
			const result =
				ticket.kind === 'market'
					? open(state.paper, request, last, now, prices)
					: place(state.paper, request, ticket.kind, ticket.price ?? 0, now)
			if (typeof result === 'string') {
				failure = result
				return state
			}
			return { ...state, paper: result }
		})
		setRejection(failure)
	}

	const closePosition = (id: string) =>
		workbenchStore.update((state) => {
			const target = state.paper.positions.find((item) => item.id === id)
			if (!target) return state
			const price = prices.get(target.instrumentId) ?? target.entry
			return {
				...state,
				paper: close(state.paper, id, price, Math.floor(Date.now() / 1000)),
			}
		})

	return { rejection, submit, closePosition, cancelOrder, configure, reset }
}

export type PaperActions = ReturnType<typeof usePaperActions>
