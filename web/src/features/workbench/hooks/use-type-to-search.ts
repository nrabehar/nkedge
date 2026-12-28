import { useEffect } from 'react'

import { useLatest } from '../components/chart-view/use-latest'

const TYPING =
	'input, textarea, select, [contenteditable="true"], .cm-editor, [role="dialog"], [role="menu"], [role="listbox"]'
const OPEN_DIALOG = '[role="dialog"][data-state="open"], [role="alertdialog"][data-state="open"]'
const TYPED = /^[\p{L}\d]$/u

export const useTypeToSearch = (onType: (text: string) => void): void => {
	const latest = useLatest(onType)

	useEffect(() => {
		const listener = (event: KeyboardEvent) => {
			if (event.defaultPrevented || event.ctrlKey || event.metaKey || event.altKey) return
			if (!TYPED.test(event.key)) return
			if (event.target instanceof Element && event.target.closest(TYPING)) return
			if (document.querySelector(OPEN_DIALOG)) return
			event.preventDefault()
			latest.current(event.key)
		}
		window.addEventListener('keydown', listener)
		return () => window.removeEventListener('keydown', listener)
	}, [latest])
}
