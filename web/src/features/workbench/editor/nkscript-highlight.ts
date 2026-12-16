import {
	detectStyle,
	KEYWORDS,
	listFunctions,
	listValues,
	PYTHON_KEYWORDS,
	tokenize,
} from '@nkedge/script'
import type { Token } from '@nkedge/script'
import { RangeSetBuilder } from '@codemirror/state'
import { Decoration, ViewPlugin } from '@codemirror/view'
import type { DecorationSet, EditorView, ViewUpdate } from '@codemirror/view'

const FUNCTIONS = new Set(listFunctions().map((item) => item.name))
const VALUES = new Set(listValues().map((item) => item.name))
const CLASSIC_COMMENTS = /\/\/[^\n]*|\/\*[\s\S]*?(?:\*\/|$)/g
const PYTHON_COMMENTS = /#[^\n]*/g

export type HighlightRange = { from: number; to: number; className: string; style?: string }

const classify = (token: Token, next: Token | undefined): string | undefined => {
	switch (token.kind) {
		case 'int':
		case 'float':
			return 'cm-nk-number'
		case 'string':
			return 'cm-nk-string'
		case 'color':
			return 'cm-nk-color'
		case 'keyword':
			return KEYWORDS.has(token.text) || PYTHON_KEYWORDS.has(token.text)
				? 'cm-nk-keyword'
				: undefined
		case 'identifier':
			if (next?.text === '(' || FUNCTIONS.has(token.text)) return 'cm-nk-function'
			return VALUES.has(token.text) ? 'cm-nk-builtin' : undefined
		default:
			return undefined
	}
}

export const highlightRanges = (text: string): HighlightRange[] => {
	const { tokens } = tokenize(text)
	const pattern = detectStyle(text) === 'python' ? PYTHON_COMMENTS : CLASSIC_COMMENTS
	const ranges: HighlightRange[] = []
	let cursor = 0
	const comments = (from: number, to: number) => {
		if (to <= from) return
		const gap = text.slice(from, to)
		for (const match of gap.matchAll(pattern)) {
			const start = from + match.index
			ranges.push({ from: start, to: start + match[0].length, className: 'cm-nk-comment' })
		}
	}
	tokens.forEach((token, index) => {
		if (token.kind === 'eof' || token.kind === 'newline') return
		comments(cursor, token.span.start)
		cursor = token.span.end
		const className = classify(token, tokens[index + 1])
		if (!className) return
		const range: HighlightRange = { from: token.span.start, to: token.span.end, className }
		if (token.kind === 'color') range.style = `border-bottom: 2px solid ${token.text}`
		ranges.push(range)
	})
	comments(cursor, text.length)
	return ranges.toSorted((a, b) => a.from - b.from)
}

const build = (view: EditorView): DecorationSet => {
	const builder = new RangeSetBuilder<Decoration>()
	for (const range of highlightRanges(view.state.doc.toString())) {
		builder.add(
			range.from,
			range.to,
			Decoration.mark({
				class: range.className,
				...(range.style ? { attributes: { style: range.style } } : {}),
			}),
		)
	}
	return builder.finish()
}

export const nkscriptHighlight = ViewPlugin.fromClass(
	class {
		decorations: DecorationSet

		constructor(view: EditorView) {
			this.decorations = build(view)
		}

		update(update: ViewUpdate) {
			if (update.docChanged) this.decorations = build(update.view)
		}
	},
	{ decorations: (plugin) => plugin.decorations },
)
