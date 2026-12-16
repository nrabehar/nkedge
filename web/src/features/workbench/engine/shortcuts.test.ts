import { describe, expect, it } from 'vitest'

import { matchShortcut, shortcutKeys, SHORTCUTS } from './shortcuts'
import type { KeyInput } from './shortcuts'

const press = (overrides: Partial<KeyInput>): KeyInput => ({
	key: '',
	code: '',
	altKey: false,
	ctrlKey: false,
	metaKey: false,
	shiftKey: false,
	...overrides,
})

describe('matchShortcut', () => {
	it('matches Alt letter combos by physical key', () => {
		expect(matchShortcut(press({ altKey: true, code: 'KeyA', key: 'å' }))).toBe('alert')
		expect(matchShortcut(press({ altKey: true, code: 'KeyR', key: 'r' }))).toBe('priceReset')
		expect(matchShortcut(press({ altKey: true, code: 'KeyT', key: 't' }))).toBe('toolTrend')
	})
	it('accepts Ctrl or Cmd for the mod combo', () => {
		expect(matchShortcut(press({ ctrlKey: true, key: 'k', code: 'KeyK' }))).toBe('search')
		expect(matchShortcut(press({ metaKey: true, key: 'k', code: 'KeyK' }))).toBe('search')
	})
	it('matches plain keys only without modifiers', () => {
		expect(matchShortcut(press({ key: '/' }))).toBe('indicators')
		expect(matchShortcut(press({ key: '/', ctrlKey: true }))).toBe('helpMod')
		expect(matchShortcut(press({ key: '/', altKey: true }))).toBeUndefined()
		expect(matchShortcut(press({ key: 'ArrowRight' }))).toBe('replayForward')
	})
	it('distinguishes Alt+H from Alt+Shift+H', () => {
		expect(matchShortcut(press({ altKey: true, code: 'KeyH' }))).toBe('toolHorizontal')
		expect(matchShortcut(press({ altKey: true, shiftKey: true, code: 'KeyH' }))).toBe(
			'drawings',
		)
	})
	it('matches undo and both redo forms', () => {
		expect(matchShortcut(press({ ctrlKey: true, key: 'z', code: 'KeyZ' }))).toBe('undo')
		expect(matchShortcut(press({ ctrlKey: true, key: 'y', code: 'KeyY' }))).toBe('redo')
		expect(
			matchShortcut(press({ ctrlKey: true, shiftKey: true, key: 'Z', code: 'KeyZ' })),
		).toBe('redoShift')
	})
	it('follows the typed letter on other keyboard layouts', () => {
		expect(matchShortcut(press({ altKey: true, key: 'a', code: 'KeyQ' }))).toBe('alert')
	})
	it('does not match unrelated keys', () => {
		expect(matchShortcut(press({ key: 'x', code: 'KeyX' }))).toBeUndefined()
	})
	it('keeps every combination unique', () => {
		const seen = new Set(SHORTCUTS.map((shortcut) => shortcutKeys(shortcut).join('+')))
		expect(seen.size).toBe(SHORTCUTS.length)
	})
})
