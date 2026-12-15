import { describe, expect, it } from 'vitest'

import { toEditorDiagnostics } from './diagnostics'

const item = (start: number, end: number) => ({
	severity: 'error' as const,
	code: 'E1',
	message: 'bad',
	span: { start, end },
})

describe('toEditorDiagnostics', () => {
	it('keeps real ranges', () => {
		expect(toEditorDiagnostics([item(2, 5)], 10)[0]).toMatchObject({
			from: 2,
			to: 5,
			source: 'E1',
		})
	})

	it('widens empty ranges so they stay visible', () => {
		expect(toEditorDiagnostics([item(4, 4)], 10)[0]).toMatchObject({ from: 3, to: 4 })
		expect(toEditorDiagnostics([item(0, 0)], 10)[0]).toMatchObject({ from: 0, to: 1 })
	})

	it('clamps ranges to the document', () => {
		expect(toEditorDiagnostics([item(8, 99)], 10)[0]).toMatchObject({ from: 8, to: 10 })
		expect(toEditorDiagnostics([item(0, 0)], 0)[0]).toMatchObject({ from: 0, to: 0 })
	})
})
