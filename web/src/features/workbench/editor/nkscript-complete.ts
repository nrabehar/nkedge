import { KEYWORDS, listFunctions, listValues, tokenize } from '@nkedge/script'
import { autocompletion } from '@codemirror/autocomplete'
import type { Completion, CompletionContext, CompletionResult } from '@codemirror/autocomplete'

const DECLARATORS = new Set(['let', 'mut', 'param', 'fn'])

const staticCompletions: Completion[] = [
	...[...KEYWORDS].map((name): Completion => ({ label: name, type: 'keyword', boost: -1 })),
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

export const declaredNames = (text: string): string[] => {
	const { tokens } = tokenize(text)
	const names = new Set<string>()
	tokens.forEach((token, index) => {
		if (token.kind !== 'keyword' || !DECLARATORS.has(token.text)) return
		let next = tokens[index + 1]
		if (next?.text === 'mut') next = tokens[index + 2]
		if (next?.kind === 'identifier') names.add(next.text)
	})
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
