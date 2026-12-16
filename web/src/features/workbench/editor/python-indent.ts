import { indentUnit } from '@codemirror/language'
import type { Command } from '@codemirror/view'
import { detectStyle } from '@nkedge/script'

export const PYTHON_INDENT = '    '

export const continuationAfterColon = (before: string): string | undefined => {
	if (!before.trimEnd().endsWith(':')) return undefined
	const lead = /^\s*/.exec(before)?.[0] ?? ''
	return `\n${lead}${PYTHON_INDENT}`
}

export const indentAfterColon: Command = (view) => {
	const range = view.state.selection.main
	if (!range.empty) return false
	if (detectStyle(view.state.doc.toString()) !== 'python') return false
	const line = view.state.doc.lineAt(range.head)
	const insert = continuationAfterColon(view.state.sliceDoc(line.from, range.head))
	if (!insert) return false
	view.dispatch({
		changes: { from: range.head, insert },
		selection: { anchor: range.head + insert.length },
		userEvent: 'input',
	})
	return true
}

export const pythonIndentUnit = indentUnit.of(PYTHON_INDENT)
