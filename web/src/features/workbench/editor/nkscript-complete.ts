import {
	detectStyle,
	KEYWORDS,
	libraryMembers,
	listFunctions,
	listProperties,
	listValues,
	membersBefore,
	PYTHON_KEYWORDS,
	tokenize,
	typeToString,
} from '@nkedge/script'
import type { Token } from '@nkedge/script'

import { compileCached } from '../engine/compile-cache'
import { librarySources } from '../engine/library-registry'

import { snippets } from './snippets'
import { autocompletion, startCompletion } from '@codemirror/autocomplete'
import { EditorView } from '@codemirror/view'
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

export type PropertyContext =
	| { kind: 'name'; scope: string; prefix: string }
	| { kind: 'value'; scope: string; property: string }

const unmatchedBrace = (text: string): number => {
	const open: number[] = []
	for (let index = 0; index < text.length; index++) {
		const char = text[index]
		if (char === '{') open.push(index)
		else if (char === '}') open.pop()
	}
	return open.at(-1) ?? -1
}

const scopeOf = (head: string): string | undefined => {
	const line = head.trim()
	const header = /^(tool|indicator|strategy|library)\b/.exec(line)
	if (header) return `header:${header[1] ?? ''}`
	const param = /^param\s+\w+\s*:\s*(\w+)/.exec(line)
	if (param) return `param:${param[1] ?? ''}`
	const draw = /^draw\s+(line|box|ellipse|note)\b/.exec(line)
	if (draw) return `draw:${draw[1] ?? ''}`
	return /^(show|level|fill|shade|mark|alert|enter|exit|cancel)\b/.exec(line)?.[1]
}

const lastArgument = (text: string, minDepth: number): { segment: string; commas: number } => {
	let depth = 0
	let quote = ''
	let start = 0
	let commas = 0
	for (let index = 0; index < text.length; index++) {
		const char = text[index] ?? ''
		if (quote) {
			if (char === quote) quote = ''
		} else if (char === '"' || char === "'") quote = char
		else if (char === '(' || char === '[') depth++
		else if (char === ')' || char === ']') depth--
		else if (char === ',' && depth === minDepth) {
			start = index + 1
			commas++
		}
	}
	return { segment: text.slice(start), commas }
}

const pythonPropertyContext = (before: string): PropertyContext | undefined => {
	const line = before.trim()
	const call = /^(tool|indicator|strategy|library)\s*\(/.exec(line)
	const scope = scopeOf(line)
	if (!scope) return undefined
	const { segment, commas } = lastArgument(call ? line.slice(call[0].length) : line, call ? 0 : 0)
	if (commas === 0 && !call) return undefined
	if (!call && /[{}]/.test(line)) return undefined
	const value = /^\s*(\w+)\s*=\s*\w*$/.exec(segment)
	if (value) return { kind: 'value', scope, property: value[1] ?? '' }
	const name = /^\s*(\w*)$/.exec(segment)
	return name && (commas > 0 || call) ? { kind: 'name', scope, prefix: name[1] ?? '' } : undefined
}

export const propertyContext = (before: string): PropertyContext | undefined => {
	const classic = classicPropertyContext(before)
	return classic ?? pythonPropertyContext(before)
}

const classicPropertyContext = (before: string): PropertyContext | undefined => {
	const brace = unmatchedBrace(before)
	if (brace < 0) return undefined
	const scope = scopeOf(before.slice(0, brace))
	if (!scope) return undefined
	const segment =
		before
			.slice(brace + 1)
			.split(',')
			.at(-1) ?? ''
	const value = /^\s*(\w+)\s*:\s*\w*$/.exec(segment)
	if (value) return { kind: 'value', scope, property: value[1] ?? '' }
	const name = /^\s*(\w*)$/.exec(segment)
	return name ? { kind: 'name', scope, prefix: name[1] ?? '' } : undefined
}

export const memberNames = (text: string): string[] => {
	const names = new Set<string>(['prev'])
	for (const block of text.matchAll(/\btype\s+\w+\s*\{([^}]*)\}/g)) {
		for (const field of (block[1] ?? '').matchAll(/(\w+)\s*:/g)) names.add(field[1] ?? '')
	}
	for (const method of text.matchAll(/\bfn\s+\w+\.(\w+)/g)) names.add(method[1] ?? '')
	return [...names]
}

const lineBefore = (context: CompletionContext): string => {
	const line = context.state.doc.lineAt(context.pos)
	return context.state.sliceDoc(line.from, context.pos)
}

const propertyResult = (
	context: CompletionContext,
	found: PropertyContext,
	python: boolean,
): CompletionResult | null => {
	const word = context.matchBefore(/\w*/)
	if (!word) return null
	const properties = listProperties(found.scope)
	if (found.kind === 'value') {
		const property = properties.find((item) => item.name === found.property)
		const values =
			property?.type === 'color'
				? listValues()
						.filter((spec) => spec.category === 'color')
						.map((spec) => spec.name)
				: (property?.values ?? [])
		if (values.length === 0) return null
		return {
			from: word.from,
			options: values.map((value): Completion => ({ label: value, type: 'enum' })),
			validFor: /^\w*$/,
		}
	}
	return {
		from: word.from,
		options: properties.map((item): Completion => ({
			label: item.name,
			type: 'property',
			detail: item.type,
			apply: `${item.name}${python ? '=' : ': '}`,
		})),
		validFor: /^\w*$/,
	}
}

const TYPE_NAMES = [
	'int',
	'number',
	'bool',
	'text',
	'color',
	'source',
	'percent',
	'session',
	'list',
	'map',
	'matrix',
]

const importedAliases = (text: string): Map<string, string> =>
	new Map(
		[...text.matchAll(/^\s*import\s+"([^"]+)"\s+as\s+(\w+)/gm)].map((match) => [
			match[2] ?? '',
			match[1] ?? '',
		]),
	)

const importResult = (context: CompletionContext): CompletionResult | null => {
	const word = context.matchBefore(/^\s*import\s+"[^"]*/m)
	if (!word) return null
	const quote = word.text.lastIndexOf('"')
	return {
		from: word.from + quote + 1,
		options: Object.keys(librarySources()).map((name): Completion => ({
			label: name,
			type: 'namespace',
			apply: `${name}" as `,
		})),
		validFor: /^[^"]*$/,
	}
}

export const annotationAhead = (line: string): boolean =>
	/^\s*(?:(?:let|mut|param|input)\s+(?:mut\s+)?)?\w+\s*:\s*\w*$/.test(line) ||
	/\(\s*(?:[^()]*,\s*)?\w+\s*:\s*\w*$/.test(line) ||
	/->\s*\w*$/.test(line)

const typeResult = (context: CompletionContext): CompletionResult | null => {
	const line = lineBefore(context)
	const word = context.matchBefore(/\w*/)
	if (!word) return null
	const annotation = annotationAhead(line)
	if (!annotation) return null
	const declared = [...context.state.doc.toString().matchAll(/\b(?:type|enum)\s+(\w+)/g)].map(
		(match) => match[1] ?? '',
	)
	const aliases = [...importedAliases(context.state.doc.toString()).entries()].flatMap(
		([alias, library]) =>
			libraryMembers(librarySources()[library] ?? '')
				.filter((member) => member.kind === 'type' || member.kind === 'enum')
				.map((member) => `${alias}.${member.name}`),
	)
	return {
		from: word.from,
		options: [...TYPE_NAMES, ...declared, ...aliases].map((name): Completion => ({
			label: name,
			type: 'type',
		})),
		validFor: /^\w*$/,
	}
}

const memberResult = (context: CompletionContext): CompletionResult | null => {
	const word = context.matchBefore(/\.\w*/)
	if (!word) return null
	const text = context.state.doc.toString()
	const owner = /(\w+)$/.exec(text.slice(0, word.from))?.[1]
	const library = owner ? importedAliases(text).get(owner) : undefined
	if (library) {
		return {
			from: word.from + 1,
			options: libraryMembers(librarySources()[library] ?? '').map((member): Completion => ({
				label: member.name,
				type:
					member.kind === 'fn'
						? 'function'
						: member.kind === 'let'
							? 'constant'
							: 'class',
				detail: member.signature,
			})),
			validFor: /^\w*$/,
		}
	}
	const typed = membersBefore(compileCached(text).analysis, Math.max(word.from - 1, 0))
	if (typed) {
		return {
			from: word.from + 1,
			options: typed.map((member): Completion => ({
				label: member.name,
				type: 'property',
				detail: member.detail,
			})),
			validFor: /^\w*$/,
		}
	}
	return {
		from: word.from + 1,
		options: memberNames(context.state.doc.toString()).map((name): Completion => ({
			label: name,
			type: 'property',
		})),
		validFor: /^\w*$/,
	}
}

const source = (context: CompletionContext): CompletionResult | null => {
	const member = memberResult(context)
	if (member) return member
	const importing = importResult(context)
	if (importing) return importing
	const found = propertyContext(lineBefore(context))
	if (found) {
		return propertyResult(
			context,
			found,
			detectStyle(context.state.doc.toString()) === 'python',
		)
	}
	const typing = typeResult(context)
	if (typing) return typing
	const word = context.matchBefore(/[A-Za-z_][A-Za-z0-9_]*/)
	if (!word || (word.from === word.to && !context.explicit)) return null
	const text = context.state.doc.toString()
	const types = new Map<string, string>()
	for (const symbols of compileCached(text).analysis.declarations.values()) {
		for (const symbol of symbols)
			types.set(symbol.name, `${typeToString(symbol.type)} · ${symbol.qualifier}`)
	}
	const local = declaredNames(text).map((name): Completion => ({
		label: name,
		type: 'variable',
		detail: types.get(name) ?? 'script',
		boost: 2,
	}))
	return {
		from: word.from,
		options: [...local, ...staticCompletions, ...snippets],
		validFor: /^[A-Za-z0-9_]*$/,
	}
}

const TRIGGERS = new Set(['=', ':', ','])

const reopen = EditorView.inputHandler.of((view, _from, _to, text) => {
	const before = view.state.sliceDoc(
		Math.max(0, view.state.selection.main.head - 1),
		view.state.selection.main.head,
	)
	if (TRIGGERS.has(text) || (text === ' ' && before === ',')) {
		queueMicrotask(() => startCompletion(view))
	}
	return false
})

export const nkscriptCompletion = [autocompletion({ override: [source] }), reopen]
