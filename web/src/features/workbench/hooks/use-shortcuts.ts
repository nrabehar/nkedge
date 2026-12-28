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
		const run = (event: KeyboardEvent) => {
			const target = event.target
			if (target instanceof Element && target.closest(EDITABLE)) return
			const id = matchShortcut(event)
			if (id !== undefined && latest.current(id)) event.preventDefault()
		}
		const beforeMenus = (event: KeyboardEvent) => event.altKey && run(event)
		const afterMenus = (event: KeyboardEvent) => event.altKey || run(event)
		window.addEventListener('keydown', beforeMenus, true)
		window.addEventListener('keydown', afterMenus)
		return () => {
			window.removeEventListener('keydown', beforeMenus, true)
			window.removeEventListener('keydown', afterMenus)
		}
	}, [])
}
