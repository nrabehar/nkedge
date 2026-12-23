type Listener = () => void

interface Pending {
	resolve: (confirmed: boolean) => void
}

let pending: Pending | null = null
let waiting: Promise<boolean> | null = null
const listeners = new Set<Listener>()

const notify = () => {
	for (const listener of listeners) listener()
}

export const reauthStore = {
	subscribe: (listener: Listener) => {
		listeners.add(listener)
		return () => {
			listeners.delete(listener)
		}
	},
	isOpen: () => pending !== null,
	request: (): Promise<boolean> => {
		if (waiting) return waiting
		waiting = new Promise<boolean>((resolve) => {
			pending = { resolve }
		})
		notify()
		return waiting
	},
	settle: (confirmed: boolean) => {
		const current = pending
		pending = null
		waiting = null
		notify()
		current?.resolve(confirmed)
	},
}
