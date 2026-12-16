export const SHORTCUTS = [
	{ id: 'search', modifier: 'mod', key: 'k', label: 'K' },
	{ id: 'indicators', modifier: 'none', key: '/', label: '/' },
	{ id: 'alert', modifier: 'alt', code: 'KeyA', label: 'A' },
	{ id: 'replay', modifier: 'alt', code: 'KeyR', label: 'R' },
	{ id: 'editor', modifier: 'alt', code: 'KeyE', label: 'E' },
	{ id: 'tester', modifier: 'alt', code: 'KeyT', label: 'T' },
	{ id: 'watchlist', modifier: 'alt', code: 'KeyW', label: 'W' },
	{ id: 'volume', modifier: 'alt', code: 'KeyV', label: 'V' },
	{ id: 'magnet', modifier: 'alt', code: 'KeyM', label: 'M' },
	{ id: 'drawings', modifier: 'alt-shift', code: 'KeyH', label: 'H' },
	{ id: 'replayForward', modifier: 'none', key: 'ArrowRight', label: '→' },
	{ id: 'replayBack', modifier: 'none', key: 'ArrowLeft', label: '←' },
	{ id: 'replayPlay', modifier: 'shift', key: 'ArrowDown', label: '↓' },
	{ id: 'help', modifier: 'none', key: '?', label: '?' },
] as const

export type ShortcutId = (typeof SHORTCUTS)[number]['id']

export type KeyInput = {
	key: string
	code: string
	altKey: boolean
	ctrlKey: boolean
	metaKey: boolean
	shiftKey: boolean
}

type Modifier = (typeof SHORTCUTS)[number]['modifier']

const modifierTests: Record<Modifier, (input: KeyInput) => boolean> = {
	mod: (input) => (input.ctrlKey || input.metaKey) && !input.altKey,
	alt: (input) => input.altKey && !input.ctrlKey && !input.metaKey && !input.shiftKey,
	'alt-shift': (input) => input.altKey && !input.ctrlKey && !input.metaKey && input.shiftKey,
	shift: (input) => input.shiftKey && !input.ctrlKey && !input.metaKey && !input.altKey,
	none: (input) => !input.ctrlKey && !input.metaKey && !input.altKey,
}

export const matchShortcut = (input: KeyInput): ShortcutId | undefined => {
	for (const shortcut of SHORTCUTS) {
		if (!modifierTests[shortcut.modifier](input)) continue
		if ('code' in shortcut ? input.code === shortcut.code : input.key === shortcut.key) {
			return shortcut.id
		}
	}
	return undefined
}

const prefixes: Record<Modifier, string[]> = {
	mod: ['Ctrl'],
	alt: ['Alt'],
	'alt-shift': ['Alt', 'Shift'],
	shift: ['Shift'],
	none: [],
}

export const shortcutKeys = (shortcut: (typeof SHORTCUTS)[number]): string[] => [
	...prefixes[shortcut.modifier],
	shortcut.label,
]
