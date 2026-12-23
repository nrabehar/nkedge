import { EditorView } from '@codemirror/view'

export const editorTheme = EditorView.theme({
	'&': {
		height: '100%',
		backgroundColor: 'var(--background)',
		color: 'var(--foreground)',
		fontSize: 'var(--editor-font)',
	},
	'&.cm-focused': { outline: 'none' },
	'.cm-scroller': { fontFamily: 'var(--font-mono)', lineHeight: '1.6' },
	'.cm-content': { caretColor: 'var(--foreground)', padding: '8px 0' },
	'.cm-cursor': { borderLeftColor: 'var(--foreground)' },
	'.cm-gutters': {
		backgroundColor: 'var(--background)',
		color: 'var(--muted-foreground)',
		border: 'none',
	},
	'.cm-activeLine': { backgroundColor: 'color-mix(in oklch, var(--foreground) 5%, transparent)' },
	'.cm-activeLineGutter': { backgroundColor: 'transparent', color: 'var(--foreground)' },
	'.cm-selectionBackground, &.cm-focused > .cm-scroller > .cm-selectionLayer .cm-selectionBackground':
		{ backgroundColor: 'color-mix(in oklch, var(--ring) 30%, transparent)' },
	'.cm-matchingBracket': {
		backgroundColor: 'color-mix(in oklch, var(--ring) 25%, transparent)',
		outline: 'none',
	},
	'.cm-tooltip': {
		backgroundColor: 'var(--popover)',
		color: 'var(--popover-foreground)',
		border: '1px solid var(--border)',
		borderRadius: '8px',
		overflow: 'hidden',
	},
	'.cm-tooltip-autocomplete ul': {
		fontFamily: 'var(--font-mono)',
		fontSize: 'calc(var(--editor-font) * 0.92)',
	},
	'.cm-tooltip-autocomplete ul li[aria-selected]': {
		backgroundColor: 'var(--accent)',
		color: 'var(--accent-foreground)',
	},
	'.cm-completionDetail': {
		color: 'var(--muted-foreground)',
		fontStyle: 'normal',
		marginLeft: '8px',
	},
	'.cm-completionInfo': { maxWidth: '280px', whiteSpace: 'normal', padding: '6px 8px' },
	'.cm-diagnostic': { padding: '4px 8px' },
	'.cm-lintRange-error': {
		backgroundImage: 'none',
		textDecoration: 'underline wavy var(--destructive)',
	},
	'.cm-lintRange-warning': {
		backgroundImage: 'none',
		textDecoration: 'underline wavy var(--warning)',
	},
	'.cm-nk-hover, .cm-nk-signature': {
		padding: '6px 10px',
		maxWidth: '420px',
		fontSize: 'calc(var(--editor-font) * 0.92)',
		fontFamily: 'var(--font-mono)',
	},
	'.cm-nk-hover-title': { fontWeight: '600' },
	'.cm-nk-hover-detail': {
		color: 'var(--muted-foreground)',
		fontSize: 'calc(var(--editor-font) * 0.85)',
	},
	'.cm-nk-hover-summary': {
		color: 'var(--muted-foreground)',
		fontFamily: 'var(--font-sans)',
		whiteSpace: 'normal',
		marginTop: '4px',
	},
	'.cm-nk-signature-parameter': { color: 'var(--muted-foreground)' },
	'.cm-nk-signature-active': { color: 'var(--foreground)', fontWeight: '700' },
	'.cm-nk-keyword': { color: 'var(--ring)', fontWeight: '600' },
	'.cm-nk-number': { color: 'var(--warning)' },
	'.cm-nk-string': { color: 'var(--up)' },
	'.cm-nk-color': { color: 'var(--foreground)' },
	'.cm-nk-function': { color: 'color-mix(in oklch, var(--foreground) 60%, var(--ring))' },
	'.cm-nk-builtin': { color: 'color-mix(in oklch, var(--foreground) 70%, var(--warning))' },
	'.cm-nk-comment': { color: 'var(--muted-foreground)', fontStyle: 'italic' },
})
