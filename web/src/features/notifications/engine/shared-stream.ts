const NAME = 'nkedge:notifications'

type StreamEvent = { name: string; data: string }

const STATES = ['open', 'error'] as const

export const openSharedStream = (
	url: string,
	names: readonly string[],
	onEvent: (event: StreamEvent) => void,
): (() => void) => {
	const channel = new BroadcastChannel(NAME)
	const stop = new AbortController()
	channel.addEventListener('message', ({ data }: MessageEvent<StreamEvent>) => onEvent(data))

	const listen = (): Promise<void> => {
		if (stop.signal.aborted) return Promise.resolve()
		const source = new EventSource(url, { withCredentials: true })
		const pass = (name: string, data = '') => {
			if (stop.signal.aborted) return
			onEvent({ name, data })
			channel.postMessage({ name, data })
		}
		for (const name of STATES) source.addEventListener(name, () => pass(name))
		for (const name of names) {
			source.addEventListener(name, (event) => pass(name, String(event.data)))
		}
		return new Promise((resolve) => {
			stop.signal.addEventListener('abort', () => {
				source.close()
				resolve()
			})
		})
	}

	if ('locks' in navigator) {
		navigator.locks.request(NAME, { signal: stop.signal }, listen).catch(() => undefined)
	} else {
		void listen()
	}
	return () => {
		stop.abort()
		channel.close()
	}
}
