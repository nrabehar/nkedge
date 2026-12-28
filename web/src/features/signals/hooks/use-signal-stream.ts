import { useQueryClient } from '@tanstack/react-query'
import { useEffect, useState } from 'react'

import { buildUrl } from '$api/http-client'
import { useCan } from '#/auth'

import { signalSchema, type Signal } from '../api/signals-api'
import { mergeSignal } from '../engine/signal-cache'
import { signalKeys } from './use-signals'

const parse = (data: unknown) => {
	try {
		return signalSchema.safeParse(JSON.parse(String(data)))
	} catch {
		return undefined
	}
}

export type StreamState = 'off' | 'connecting' | 'live' | 'retrying'

export const useSignalStream = (): StreamState => {
	const [state, setState] = useState<StreamState>('connecting')
	const client = useQueryClient()
	const allowed = useCan('use_signals')

	useEffect(() => {
		if (!allowed) return undefined
		const source = new EventSource(buildUrl('/v1/signals/stream'), { withCredentials: true })
		let opened = false
		source.addEventListener('open', () => {
			if (opened) void client.invalidateQueries({ queryKey: signalKeys.root })
			opened = true
			setState('live')
		})
		source.addEventListener('error', () => setState('retrying'))
		source.addEventListener('signal', (event) => {
			const parsed = parse(event.data)
			if (!parsed?.success) return
			client.setQueryData<Signal[]>(signalKeys.list, (list) =>
				list ? mergeSignal(list, parsed.data) : list,
			)
			for (const queryKey of [
				signalKeys.detail(parsed.data.id),
				signalKeys.record('published'),
				signalKeys.history('published'),
			])
				void client.invalidateQueries({ queryKey })
		})
		source.addEventListener('track', () => {
			void client.invalidateQueries({ queryKey: signalKeys.tracks })
			void client.invalidateQueries({ queryKey: signalKeys.models })
		})
		return () => source.close()
	}, [allowed, client])

	return allowed ? state : 'off'
}
