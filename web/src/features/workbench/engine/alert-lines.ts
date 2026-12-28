import type { AlertLine, LineSet } from '#/notifications'

import { compileCached } from './compile-cache'
import type { CompiledScript } from './run-script'

const PRICE = 'close'

const compiles = (source: string, codes: readonly string[]): boolean =>
	compileCached(
		`${source}\n\n${codes.map((code, at) => `alertCheck${String(at)} = crossover(${code}, 0)`).join('\n')}\n`,
	).runnable

const distinct = (lines: readonly AlertLine[]): AlertLine[] => {
	const names = new Set<string>()
	const codes = new Set<string>()
	return lines.filter(({ name, code }) => {
		if (names.has(name) || codes.has(code)) return false
		names.add(name)
		codes.add(code)
		return true
	})
}

export const alertLines = (
	source: string,
	{ analysis }: Pick<CompiledScript, 'analysis'>,
	priceName: string,
): LineSet | undefined => {
	const codeOf = (span: { start: number; end: number }) =>
		source.slice(span.start, span.end).replaceAll(/\s*\n\s*/g, ' ')
	const shown = distinct(
		analysis.outputs.flatMap(({ kind, title, statement }) =>
			kind === 'show' && statement.subject && !statement.condition
				? [{ name: title, code: codeOf(statement.subject.span) }]
				: [],
		),
	)
	const levels = analysis.outputs.flatMap(({ kind, title, statement }) =>
		kind === 'level' && statement.subject
			? [
					{
						name: title,
						code: codeOf(statement.subject.span),
						named: Boolean(statement.title),
					},
				]
			: [],
	)
	const labelled = levels.filter(({ named }) => named).map(({ name, code }) => ({ name, code }))
	const all = compiles(
		source,
		[...shown, ...labelled].map(({ code }) => code),
	)
	const usable = ({ code }: AlertLine) => all || compiles(source, [code])
	const lines = shown.filter(usable)
	if (lines.length === 0) return undefined
	const named = labelled.filter(usable)
	const fixed = levels.find(({ code }) => Number.isFinite(Number(code)))
	const { overlay } = analysis.script
	const price = { name: priceName, code: PRICE }
	return {
		lines,
		targets: distinct([...(overlay ? [price] : []), ...named, ...lines]),
		against: overlay ? PRICE : (named[0]?.code ?? ''),
		value: fixed?.code ?? '',
	}
}
