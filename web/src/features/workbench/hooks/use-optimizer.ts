import type { Optimization } from '@nkedge/script'
import { useCallback, useEffect, useRef, useState } from 'react'

import { librarySources } from '../engine/library-registry'
import type { OptimizeJob } from '../engine/optimize-run'
import type { WorkerReply } from '../engine/optimize.worker'

export type OptimizerState =
	| { status: 'idle' }
	| { status: 'running'; done: number; total: number }
	| { status: 'done'; result: Optimization }
	| { status: 'error'; message: string }

const IDLE: OptimizerState = { status: 'idle' }

export const useOptimizer = () => {
	const [state, setState] = useState<OptimizerState>(IDLE)
	const worker = useRef<Worker>(undefined)

	const stop = useCallback(() => {
		worker.current?.terminate()
		worker.current = undefined
	}, [])

	useEffect(() => stop, [stop])

	const start = useCallback(
		(job: OptimizeJob) => {
			stop()
			setState({ status: 'running', done: 0, total: 0 })
			const next = new Worker(new URL('../engine/optimize.worker.ts', import.meta.url), {
				type: 'module',
			})
			worker.current = next
			next.addEventListener('message', (event: MessageEvent<WorkerReply>) => {
				const reply = event.data
				if (reply.type === 'progress') {
					setState({ status: 'running', done: reply.done, total: reply.total })
					return
				}
				setState(
					reply.type === 'done'
						? { status: 'done', result: reply.result }
						: { status: 'error', message: reply.message },
				)
				stop()
			})
			next.addEventListener('error', (event) => {
				setState({ status: 'error', message: event.message })
				stop()
			})
			next.postMessage({ ...job, libraries: librarySources() }, { transfer: [] })
		},
		[stop],
	)

	const cancel = useCallback(() => {
		stop()
		setState(IDLE)
	}, [stop])

	const reset = useCallback(() => setState(IDLE), [])

	return { state, start, cancel, reset }
}
