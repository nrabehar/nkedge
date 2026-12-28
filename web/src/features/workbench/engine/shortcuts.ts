export const SHORTCUTS = [
	{ id: 'undo', modifier: 'mod', key: 'z', label: 'Z' },
	{ id: 'redo', modifier: 'mod', key: 'y', label: 'Y' },
	{ id: 'redoShift', modifier: 'mod-shift', key: 'z', label: 'Z' },
	{ id: 'search', modifier: 'mod', key: 'k', label: 'K' },
	{ id: 'indicators', modifier: 'none', key: '/', label: '/' },
	{ id: 'alert', modifier: 'alt', key: 'a', label: 'A' },
	{ id: 'replay', modifier: 'alt-shift', key: 'r', label: 'R' },
	{ id: 'editor', modifier: 'alt', key: 'e', label: 'E' },
	{ id: 'tester', modifier: 'alt-shift', key: 't', label: 'T' },
	{ id: 'watchlist', modifier: 'alt', key: 'w', label: 'W' },
	{ id: 'nextMarket', modifier: 'alt', key: 'ArrowDown', label: '↓' },
	{ id: 'previousMarket', modifier: 'alt', key: 'ArrowUp', label: '↑' },
	{ id: 'volume', modifier: 'alt-shift', key: 'v', label: 'V' },
	{ id: 'toolTrend', modifier: 'alt', key: 't', label: 'T' },
	{ id: 'toolHorizontal', modifier: 'alt', key: 'h', label: 'H' },
	{ id: 'toolHorizontalRay', modifier: 'alt', key: 'j', label: 'J' },
	{ id: 'toolVertical', modifier: 'alt', key: 'v', label: 'V' },
	{ id: 'toolCross', modifier: 'alt', key: 'c', label: 'C' },
	{ id: 'priceReset', modifier: 'alt', key: 'r', label: 'R' },
	{ id: 'priceInvert', modifier: 'alt', key: 'i', label: 'I' },
	{ id: 'pricePercent', modifier: 'alt', key: 'p', label: 'P' },
	{ id: 'priceLog', modifier: 'alt', key: 'l', label: 'L' },
	{ id: 'magnet', modifier: 'alt', key: 'm', label: 'M' },
	{ id: 'drawings', modifier: 'alt-shift', key: 'h', label: 'H' },
	{ id: 'replayForward', modifier: 'none', key: 'ArrowRight', label: '→' },
	{ id: 'replayBack', modifier: 'none', key: 'ArrowLeft', label: '←' },
	{ id: 'replayPlay', modifier: 'shift', key: 'ArrowDown', label: '↓' },
	{ id: 'help', modifier: 'none', key: '?', label: '?' },
	{ id: 'helpMod', modifier: 'mod', key: '/', label: '/' },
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
	mod: (input) => (input.ctrlKey || input.metaKey) && !input.altKey && !input.shiftKey,
	'mod-shift': (input) => (input.ctrlKey || input.metaKey) && !input.altKey && input.shiftKey,
	alt: (input) => input.altKey && !input.ctrlKey && !input.metaKey && !input.shiftKey,
	'alt-shift': (input) => input.altKey && !input.ctrlKey && !input.metaKey && input.shiftKey,
	shift: (input) => input.shiftKey && !input.ctrlKey && !input.metaKey && !input.altKey,
	none: (input) => !input.ctrlKey && !input.metaKey && !input.altKey,
}

const LETTER = /^[a-z]$/

const keyMatches = (wanted: string, input: KeyInput): boolean => {
	const key = input.key.toLowerCase()
	if (input.key === wanted || key === wanted) return true
	return LETTER.test(wanted) && !LETTER.test(key) && input.code === `Key${wanted.toUpperCase()}`
}

export const matchShortcut = (input: KeyInput): ShortcutId | undefined => {
	for (const shortcut of SHORTCUTS) {
		if (!modifierTests[shortcut.modifier](input)) continue
		if (keyMatches(shortcut.key, input)) return shortcut.id
	}
	return undefined
}

const prefixes: Record<Modifier, string[]> = {
	mod: ['Ctrl'],
	'mod-shift': ['Ctrl', 'Shift'],
	alt: ['Alt'],
	'alt-shift': ['Alt', 'Shift'],
	shift: ['Shift'],
	none: [],
}

export const shortcutKeys = (shortcut: (typeof SHORTCUTS)[number]): string[] => [
	...prefixes[shortcut.modifier],
	shortcut.label,
]

export const SHORTCUT_TOOLS = {
	toolTrend: 'builtin:tool:trend',
	toolHorizontal: 'builtin:tool:horizontal',
	toolHorizontalRay: 'builtin:tool:horizontal-ray',
	toolVertical: 'builtin:tool:vertical',
	toolCross: 'builtin:tool:cross',
} as const satisfies Partial<Record<ShortcutId, string>>

export const toolShortcutKeys = (toolId: string): string[] | undefined => {
	const entry = Object.entries(SHORTCUT_TOOLS).find(([, id]) => id === toolId)
	const shortcut = SHORTCUTS.find((item) => item.id === entry?.[0])
	return shortcut ? shortcutKeys(shortcut) : undefined
}
