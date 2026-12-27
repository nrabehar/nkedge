import type { PruneResult } from '../api/fundamentals-api'

const UNITS = ['B', 'KB', 'MB', 'GB', 'TB'] as const

export const formatBytes = (bytes: number): string => {
	let value = bytes
	let unit = 0
	while (value >= 1024 && unit < UNITS.length - 1) {
		value /= 1024
		unit += 1
	}
	const digits = unit === 0 || value >= 100 ? 0 : 1
	return `${value.toFixed(digits)} ${UNITS[unit]}`
}

export const prunedRows = (result: PruneResult): number =>
	result.events + result.observations + result.documents + result.aiCalls
