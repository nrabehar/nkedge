import { acceptCompletion, closeBrackets } from '@codemirror/autocomplete'
import { defaultKeymap, history, historyKeymap, indentWithTab } from '@codemirror/commands'
import { bracketMatching } from '@codemirror/language'
import { lintGutter, setDiagnostics } from '@codemirror/lint'
import { Compartment, EditorState } from '@codemirror/state'
import {
	drawSelection,
	EditorView,
	highlightActiveLine,
	highlightActiveLineGutter,
	highlightSpecialChars,
	keymap,
	lineNumbers,
} from '@codemirror/view'
import { suggestNames, unknownName } from '@nkedge/script'
import type { Diagnostic } from '@nkedge/script'
import { useEffect, useRef, useState } from 'react'

import { cn } from '$/cn'

import { compileCached } from '../engine/compile-cache'

import { colorSwatches } from './color-swatches'
import { toEditorDiagnostics } from './diagnostics'
import { editorTheme } from './editor-theme'
import { nkscriptCompletion } from './nkscript-complete'
import { nkscriptIntel } from './nkscript-intel'
import { nkscriptHighlight } from './nkscript-highlight'
import { indentAfterColon, pythonIndentUnit } from './python-indent'

type CodeEditorProps = {
	value: string
	onChange: (value: string) => void
	diagnostics: readonly Diagnostic[]
	readOnly: boolean
	label: string
	className?: string
}

export const CodeEditor = ({
	value,
	onChange,
	diagnostics,
	readOnly,
	label,
	className,
}: CodeEditorProps) => {
	const host = useRef<HTMLDivElement>(null)
	const view = useRef<EditorView | null>(null)
	const change = useRef(onChange)
	const [access] = useState(() => new Compartment())
	const [initial] = useState({ value, readOnly, label })

	useEffect(() => {
		change.current = onChange
	}, [onChange])

	useEffect(() => {
		const element = host.current
		if (!element) return undefined
		const created = new EditorView({
			parent: element,
			state: EditorState.create({
				doc: initial.value,
				extensions: [
					lineNumbers(),
					highlightActiveLineGutter(),
					highlightSpecialChars(),
					history(),
					drawSelection(),
					bracketMatching(),
					closeBrackets(),
					highlightActiveLine(),
					lintGutter(),
					nkscriptHighlight,
					nkscriptCompletion,
					nkscriptIntel,
					colorSwatches,
					editorTheme,
					EditorView.contentAttributes.of({ 'aria-label': initial.label }),
					pythonIndentUnit,
					keymap.of([
						{ key: 'Enter', run: indentAfterColon },
						{ key: 'Tab', run: acceptCompletion },
						indentWithTab,
						...defaultKeymap,
						...historyKeymap,
					]),
					access.of([
						EditorState.readOnly.of(initial.readOnly),
						EditorView.editable.of(!initial.readOnly),
					]),
					EditorView.updateListener.of((update) => {
						if (update.docChanged) change.current(update.state.doc.toString())
					}),
				],
			}),
		})
		view.current = created
		return () => {
			created.destroy()
			view.current = null
		}
	}, [access, initial])

	useEffect(() => {
		const current = view.current
		if (!current || current.state.doc.toString() === value) return
		current.dispatch({ changes: { from: 0, to: current.state.doc.length, insert: value } })
	}, [value])

	useEffect(() => {
		view.current?.dispatch({
			effects: access.reconfigure([
				EditorState.readOnly.of(readOnly),
				EditorView.editable.of(!readOnly),
			]),
		})
	}, [access, readOnly])

	useEffect(() => {
		const current = view.current
		if (!current) return
		current.dispatch(
			setDiagnostics(
				current.state,
				toEditorDiagnostics(diagnostics, current.state.doc.length, (item) => {
					const unknown = unknownName(item.message)
					return unknown
						? suggestNames(
								compileCached(current.state.doc.toString()).analysis,
								unknown,
							)
						: []
				}),
			),
		)
	}, [diagnostics])

	return <div ref={host} className={cn('min-h-0 overflow-hidden', className)} />
}
