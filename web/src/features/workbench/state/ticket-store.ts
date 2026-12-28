import { useSyncExternalStore } from 'react'

import type { Side } from './paper-schema'
import { workbenchStore } from './workbench-store'

type TicketLevel = { kind: 'limit' | 'stop'; price: number }
export type TicketExits = { stop: number; target: number }
export type TicketIntent = {
	side: Side
	at: number
	level: TicketLevel | undefined
	exits: TicketExits | undefined
}

let current: TicketIntent | undefined
const listeners = new Set<() => void>()

const subscribe = (listener: () => void) => {
	listeners.add(listener)
	return () => {
		listeners.delete(listener)
	}
}

const read = () => current

export const requestTicket = (side: Side, level?: TicketLevel, exits?: TicketExits): void => {
	current = { side, at: Date.now(), level, exits }
	workbenchStore.update((state) =>
		state.panels.paper ? state : { ...state, panels: { ...state.panels, paper: true } },
	)
	for (const listener of listeners) listener()
}

export const forgetTicket = (): void => {
	current = undefined
	for (const listener of listeners) listener()
}

export const useTicketIntent = (): TicketIntent | undefined => useSyncExternalStore(subscribe, read)
