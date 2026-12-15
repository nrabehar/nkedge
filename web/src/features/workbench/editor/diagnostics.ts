import type { Diagnostic as EditorDiagnostic } from '@codemirror/lint'
import type { Diagnostic } from '@nkedge/script'

export const toEditorDiagnostics = (
	diagnostics: readonly Diagnostic[],
	length: number,
): EditorDiagnostic[] =>
	diagnostics.map((item) => {
		const start = Math.min(Math.max(item.span.start, 0), length)
		const end = Math.min(Math.max(item.span.end, start), length)
		if (end > start)
			return {
				from: start,
				to: end,
				severity: item.severity,
				message: item.message,
				source: item.code,
			}
		const from = start > 0 ? start - 1 : 0
		const to = Math.min(from + 1, length)
		return { from, to, severity: item.severity, message: item.message, source: item.code }
	})
