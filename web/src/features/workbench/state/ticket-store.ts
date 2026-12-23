import { useSyncExternalStore } from 'react'

import type { Side } from './paper-schema'
import { workbenchStore } from './workbench-store'

export type TicketIntent = { side: Side; at: number }

let current: TicketIntent | undefined
const listeners = new Set<() => void>()

const subscribe = (listener: () => void) => {
	listeners.add(listener)
	return () => {
		listeners.delete(listener)
	}
}

const read = () => current

export const requestTicket = (side: Side): void => {
	current = { side, at: Date.now() }
	workbenchStore.update((state) =>
		state.panels.paper ? state : { ...state, panels: { ...state.panels, paper: true } },
	)
	for (const listener of listeners) listener()
}

export const useTicketIntent = (): TicketIntent | undefined => useSyncExternalStore(subscribe, read)
