import type { Signal } from '../api/signals-api'

export type SignalGroup = { key: string; label: string; signals: Signal[] }

const dayKey = (iso: string): string => {
	const date = new Date(iso)
	return `${date.getFullYear()}-${date.getMonth()}-${date.getDate()}`
}

export const activeGroups = (
	signals: readonly Signal[],
	labels: { open: string; pending: string },
): SignalGroup[] =>
	(['open', 'pending'] as const)
		.map((state) => ({
			key: state,
			label: labels[state],
			signals: signals.filter((signal) => signal.state === state),
		}))
		.filter((group) => group.signals.length > 0)

export const dayGroups = (
	signals: readonly Signal[],
	label: (iso: string) => string,
): SignalGroup[] => {
	const groups: SignalGroup[] = []
	for (const signal of signals) {
		const key = dayKey(signal.signaledAt)
		const last = groups.at(-1)
		if (last?.key === key) last.signals.push(signal)
		else groups.push({ key, label: label(signal.signaledAt), signals: [signal] })
	}
	return groups
}
