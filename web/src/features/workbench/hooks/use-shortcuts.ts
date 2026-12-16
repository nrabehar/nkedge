import { useEffect, useRef } from 'react'

import { matchShortcut } from '../engine/shortcuts'
import type { ShortcutId } from '../engine/shortcuts'

const EDITABLE = 'input, textarea, select, [contenteditable="true"], .cm-editor, [role="dialog"]'

export const useShortcuts = (handler: (id: ShortcutId) => boolean): void => {
	const latest = useRef(handler)

	useEffect(() => {
		latest.current = handler
	}, [handler])

	useEffect(() => {
		const listener = (event: KeyboardEvent) => {
			const target = event.target
			if (target instanceof Element && target.closest(EDITABLE)) return
			const id = matchShortcut(event)
			if (id !== undefined && latest.current(id)) event.preventDefault()
		}
		window.addEventListener('keydown', listener)
		return () => window.removeEventListener('keydown', listener)
	}, [])
}
