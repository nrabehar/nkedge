import { describe, expect, it } from 'vitest'

import { PULSE_MS, pulseProgress } from './live-pulse-primitive'

describe('pulseProgress', () => {
	it('runs from zero to one over the pulse duration', () => {
		expect(pulseProgress(0)).toBe(0)
		expect(pulseProgress(PULSE_MS / 2)).toBe(0.5)
	})

	it('is over once the duration has elapsed', () => {
		expect(pulseProgress(PULSE_MS)).toBeUndefined()
		expect(pulseProgress(-1)).toBeUndefined()
	})
})
