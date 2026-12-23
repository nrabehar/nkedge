import { describe, expect, it } from 'vitest'

import { applyTemplate, removeTemplate, saveTemplate } from './template-state'

const MAX_TEMPLATES = 30
import { addIndicator, DEFAULT_STATE, parseState, updateIndicator } from './workbench-state'

const configured = () => {
	let state = addIndicator(DEFAULT_STATE, 'builtin:sma', 'a')
	state = updateIndicator(state, 'a', { params: { length: 50 }, visible: false })
	return { ...state, chartType: 'renko' as const, volume: false, scale: 'log' as const }
}

describe('templates', () => {
	it('captures the layout without instance ids', () => {
		const saved = saveTemplate(configured(), '  Trend  ', 't1', MAX_TEMPLATES)
		expect(saved.templates).toHaveLength(1)
		expect(saved.templates[0]).toMatchObject({
			name: 'Trend',
			chartType: 'renko',
			volume: false,
			scale: 'log',
		})
		expect(saved.templates[0]?.indicators[0]).toEqual({
			scriptId: 'builtin:sma',
			params: { length: 50 },
			visible: false,
		})
	})

	it('ignores empty names and replaces templates of the same name', () => {
		expect(saveTemplate(DEFAULT_STATE, '   ', 'x', MAX_TEMPLATES)).toBe(DEFAULT_STATE)
		const once = saveTemplate(configured(), 'A', '1', MAX_TEMPLATES)
		const twice = saveTemplate(once, 'A', '2', MAX_TEMPLATES)
		expect(twice.templates.map((item) => item.id)).toEqual(['2'])
	})

	it('keeps only the latest templates', () => {
		let state = DEFAULT_STATE
		for (let index = 0; index < MAX_TEMPLATES + 3; index += 1) {
			state = saveTemplate(state, `T${index}`, String(index), MAX_TEMPLATES)
		}
		expect(state.templates).toHaveLength(MAX_TEMPLATES)
		expect(state.templates.at(-1)?.name).toBe(`T${MAX_TEMPLATES + 2}`)
	})

	it('applies a template with fresh instance ids and skips missing scripts', () => {
		let state = saveTemplate(configured(), 'Trend', 't1', MAX_TEMPLATES)
		state = addIndicator(state, 'user:gone', 'b')
		const source = {
			...state,
			templates: state.templates.map((item) => ({
				...item,
				indicators: [
					...item.indicators,
					{ scriptId: 'user:gone', params: {}, visible: true },
				],
			})),
		}
		let counter = 0
		const applied = applyTemplate(
			{ ...source, indicators: [], chartType: 'candles' },
			't1',
			(scriptId) => scriptId !== 'user:gone',
			() => `n${(counter += 1)}`,
		)
		expect(applied.chartType).toBe('renko')
		expect(applied.indicators.map((item) => item.id)).toEqual(['n1'])
		expect(applied.indicators[0]?.params).toEqual({ length: 50 })
	})

	it('removes a template and parses states saved without templates', () => {
		const saved = saveTemplate(configured(), 'A', '1', MAX_TEMPLATES)
		expect(removeTemplate(saved, '1').templates).toEqual([])
		const { templates: _unused, ...legacy } = DEFAULT_STATE
		expect(parseState(legacy).templates).toEqual([])
	})
})
