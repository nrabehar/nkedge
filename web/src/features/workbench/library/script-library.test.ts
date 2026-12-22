import { describe, expect, it } from 'vitest'

import { compileScript } from '../engine/run-script'

import { findScript, groupBuiltins, NEW_SCRIPT_SOURCE, retitle, titleOf } from './script-library'

describe('script library', () => {
	it('ships a template that compiles and runs', () => {
		expect(compileScript(NEW_SCRIPT_SOURCE).runnable).toBe(true)
	})

	it('finds built-in and user scripts', () => {
		const own = [{ id: 'u1', name: 'Mine', source: 'x' }]
		expect(findScript(own, 'builtin:sma')?.builtin).toBe(true)
		expect(findScript(own, 'u1')).toEqual({
			id: 'u1',
			name: 'Mine',
			source: 'x',
			builtin: false,
		})
		expect(findScript(own, 'nope')).toBeUndefined()
	})

	it('reads and changes the title in the header', () => {
		expect(titleOf(NEW_SCRIPT_SOURCE)).toBe('My indicator')
		expect(titleOf('let x = 1')).toBeUndefined()
		expect(titleOf('indicator "Classic" { overlay: true }')).toBe('Classic')
		expect(retitle('strategy("S", overlay=True)', ' 2')).toBe('strategy("S 2", overlay=True)')
		expect(retitle('indicator "S"', ' 2')).toBe('indicator "S 2"')
		const copy = retitle(NEW_SCRIPT_SOURCE, ' (copy)')
		expect(titleOf(copy)).toBe('My indicator (copy)')
		expect(copy.endsWith(NEW_SCRIPT_SOURCE.slice(NEW_SCRIPT_SOURCE.indexOf('\n')))).toBe(true)
	})

	it('filters built-ins by name and drops empty groups', () => {
		const groups = groupBuiltins('rsi')
		expect(groups.map((group) => group.category)).toEqual(['momentum', 'strategy', 'timeframe'])
		expect(
			groupBuiltins('')
				.map((group) => group.category)
				.slice(0, 6),
		).toEqual(['cycles', 'levels', 'momentum', 'sessions', 'statistics', 'strategy'])
	})
})
