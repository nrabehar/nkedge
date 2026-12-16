import {
	detectStyle,
	KEYWORDS,
	listFunctions,
	listValues,
	PYTHON_KEYWORDS,
	tokenize,
} from '@nkedge/script'
import type { Token } from '@nkedge/script'
import { autocompletion } from '@codemirror/autocomplete'
import type { Completion, CompletionContext, CompletionResult } from '@codemirror/autocomplete'

const DECLARATORS = new Set(['let', 'mut', 'param', 'input', 'fn', 'def', 'class', 'anchor'])

const staticCompletions: Completion[] = [
	...[...new Set([...KEYWORDS, ...PYTHON_KEYWORDS])].map((name): Completion => ({
		label: name,
		type: 'keyword',
		boost: -1,
	})),
	...listValues().map((spec): Completion => ({
		label: spec.name,
		type: 'variable',
		detail: spec.category,
		info: spec.summary,
	})),
	...listFunctions().map((spec): Completion => ({
		label: spec.name,
		type: 'function',
		detail: `(${spec.params.map((param) => param.name).join(', ')})`,
		info: spec.summary,
		apply: (view, _completion, from, to) => {
			const empty = spec.params.length === 0 && !spec.rest
			view.dispatch({
				changes: { from, to, insert: `${spec.name}()` },
				selection: { anchor: from + spec.name.length + (empty ? 2 : 1) },
			})
		},
	})),
]

const startsStatement = (previous: Token | undefined): boolean =>
	previous === undefined ||
	previous.kind === 'newline' ||
	(previous.kind === 'operator' && (previous.text === '{' || previous.text === '}'))

const pythonNames = (tokens: readonly Token[]): string[] => {
	const names: string[] = []
	tokens.forEach((token, index) => {
		if (token.kind !== 'identifier' || !startsStatement(tokens[index - 1])) return
		let offset = index
		while (tokens[offset + 1]?.text === ',' && tokens[offset + 2]?.kind === 'identifier') {
			offset += 2
		}
		const next = tokens[offset + 1]?.text
		if (next === '=' || next === ':') {
			for (let at = index; at <= offset; at += 2) names.push(tokens[at]?.text ?? '')
		}
	})
	return names
}

export const declaredNames = (text: string): string[] => {
	const { tokens } = tokenize(text)
	const names = new Set<string>()
	tokens.forEach((token, index) => {
		if (token.kind !== 'keyword' || !DECLARATORS.has(token.text)) return
		let next = tokens[index + 1]
		if (next?.text === 'mut') next = tokens[index + 2]
		if (next?.kind === 'identifier') names.add(next.text)
	})
	if (detectStyle(text) === 'python') for (const name of pythonNames(tokens)) names.add(name)
	return [...names]
}

const source = (context: CompletionContext): CompletionResult | null => {
	const word = context.matchBefore(/[A-Za-z_][A-Za-z0-9_]*/)
	if (!word || (word.from === word.to && !context.explicit)) return null
	const local = declaredNames(context.state.doc.toString()).map((name): Completion => ({
		label: name,
		type: 'variable',
		detail: 'script',
		boost: 2,
	}))
	return {
		from: word.from,
		options: [...local, ...staticCompletions],
		validFor: /^[A-Za-z0-9_]*$/,
	}
}

export const nkscriptCompletion = autocompletion({ override: [source], icons: false })
