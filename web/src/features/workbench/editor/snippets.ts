import { snippetCompletion } from '@codemirror/autocomplete'
import type { Completion } from '@codemirror/autocomplete'

const make = (label: string, template: string, detail: string): Completion =>
	snippetCompletion(template, { label, detail, type: 'text', boost: -2 })

export const snippets: Completion[] = [
	make('indicator', 'indicator "${Name}"\n${}', 'indicator header'),
	make('strategy', 'strategy "${Name}" { capital: 10000 }\n${}', 'strategy header'),
	make('library', 'library "${Name}"\n${}', 'library header'),
	make('param', 'param ${length}: int = ${14}', 'parameter'),
	make('for', 'for ${i} = ${0} to ${10} {\n\t${}\n}', 'counted loop'),
	make('forin', 'for ${item} in ${items} {\n\t${}\n}', 'loop over a list'),
	make('while', 'while ${condition} {\n\t${}\n}', 'while loop'),
	make('if', 'if ${condition} {\n\t${}\n} else {\n\t${}\n}', 'condition'),
	make('switch', 'switch ${value} {\n\t${1} -> ${a}\n\telse -> ${b}\n}', 'switch'),
	make('enum', 'enum ${Name} { ${first}, ${second} }', 'enumeration'),
	make('type', 'type ${Name} {\n\t${field}: ${number}\n}', 'record type'),
	make('fn', 'fn ${name}(${x}: ${number}) -> ${number} {\n\t${x}\n}', 'function'),
	make(
		'export fn',
		'export fn ${name}(${x}: ${number}) -> ${number} {\n\t${x}\n}',
		'library function',
	),
	make('import', 'import "${Library}" as ${alias}', 'import a library'),
	make(
		'enter long',
		'enter long when ${condition} { stop: ${close - atr(14)}, target: ${close + atr(14)} }',
		'long entry',
	),
	make(
		'enter short',
		'enter short when ${condition} { stop: ${close + atr(14)}, target: ${close - atr(14)} }',
		'short entry',
	),
	make(
		'draw line',
		'draw line (${time}, ${low}) to (${time}, ${high}) when ${condition}',
		'line drawing',
	),
	make('alert', 'alert when ${condition} as "${Message}"', 'alert'),
	make('trace', 'trace when ${condition} as "${Title}" { message: "${text}" }', 'log line'),
	make('mark', 'mark when ${condition} { shape: "arrowUp", place: "below" }', 'chart mark'),
]
