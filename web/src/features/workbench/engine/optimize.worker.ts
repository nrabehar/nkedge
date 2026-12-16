import type { Optimization } from '@nkedge/script'

import { runOptimization } from './optimize-run'
import type { OptimizeJob } from './optimize-run'

export type WorkerReply =
	| { type: 'progress'; done: number; total: number }
	| { type: 'done'; result: Optimization }
	| { type: 'error'; message: string }

const post = (reply: WorkerReply) => postMessage(reply)

self.addEventListener('message', (event: MessageEvent<OptimizeJob>) => {
	let last = 0
	try {
		const result = runOptimization(event.data, (done, total) => {
			const now = performance.now()
			if (done === total || now - last > 100) {
				last = now
				post({ type: 'progress', done, total })
			}
		})
		post({ type: 'done', result })
	} catch (thrown) {
		post({ type: 'error', message: thrown instanceof Error ? thrown.message : String(thrown) })
	}
})
