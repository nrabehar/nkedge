import type { Signal } from '../api/signals-api'

export const tradeOfSignal = (signal: Signal) => ({
	instrumentId: signal.instrumentId,
	side: signal.side,
	entry: signal.entryPrice ?? signal.orderPrice ?? undefined,
	stop: signal.stop ?? undefined,
	target: signal.target ?? undefined,
	signal: { id: signal.id, model: signal.model },
})
