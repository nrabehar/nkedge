import type { Action, Diagnostic as EditorDiagnostic } from '@codemirror/lint'
import type { EditorView } from '@codemirror/view'
import type { Diagnostic } from '@nkedge/script'

export type Fixes = (diagnostic: Diagnostic) => readonly string[]

const actionsFor = (names: readonly string[]): Action[] =>
	names.map((name) => ({
		name: `Use ${name}`,
		apply: (view: EditorView, from: number, to: number) => {
			view.dispatch({ changes: { from, to, insert: name } })
		},
	}))

export const toEditorDiagnostics = (
	diagnostics: readonly Diagnostic[],
	length: number,
	fixes?: Fixes,
): EditorDiagnostic[] =>
	diagnostics.map((item) => {
		const start = Math.min(Math.max(item.span.start, 0), length)
		const end = Math.min(Math.max(item.span.end, start), length)
		const actions = fixes ? actionsFor(fixes(item)) : []
		const extra = actions.length > 0 ? { actions } : {}
		if (end > start)
			return {
				from: start,
				to: end,
				severity: item.severity,
				message: item.message,
				source: item.code,
				...extra,
			}
		const from = start > 0 ? start - 1 : 0
		const to = Math.min(from + 1, length)
		return {
			from,
			to,
			severity: item.severity,
			message: item.message,
			source: item.code,
			...extra,
		}
	})
