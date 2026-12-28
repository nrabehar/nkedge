export type Table = string[][]

const DELIMITERS = ['\t', ';', ','] as const

const ENTITIES: Readonly<Record<string, string>> = {
	nbsp: ' ',
	amp: '&',
	lt: '<',
	gt: '>',
	quot: '"',
}

export const decodeFile = (bytes: Uint8Array): string => {
	const [first, second] = bytes
	if (first === 0xff && second === 0xfe) return new TextDecoder('utf-16le').decode(bytes)
	if (first === 0xfe && second === 0xff) return new TextDecoder('utf-16be').decode(bytes)
	if (bytes.length > 3 && bytes[1] === 0 && bytes[3] === 0) {
		return new TextDecoder('utf-16le').decode(bytes)
	}
	return new TextDecoder('utf-8').decode(bytes)
}

const cellText = (html: string): string =>
	html
		.replace(/<[^>]*>/g, '')
		.replace(/&#(\d+);/g, (_, code: string) => String.fromCodePoint(Number(code)))
		.replace(/&([a-z]+);/gi, (whole, name: string) => ENTITIES[name.toLowerCase()] ?? whole)
		.replace(/\s+/g, ' ')
		.trim()

const readHtml = (text: string): Table =>
	[...text.matchAll(/<tr\b[\s\S]*?(?=<tr\b|<\/table|$)/gi)].map(([row]) =>
		[...row.matchAll(/<t[dh]\b([^>]*)>([\s\S]*?)(?=<t[dh]\b|<\/t[dhr]>|$)/gi)]
			.filter(([, attributes]) => !/class\s*=\s*"?hidden/i.test(attributes ?? ''))
			.map(([, , content]) => cellText(content ?? '')),
	)

const splitLine = (text: string, delimiter: string): Table => {
	const rows: Table = []
	let row: string[] = []
	let cell = ''
	let quoted = false
	for (let index = 0; index < text.length; index += 1) {
		const char = text[index] ?? ''
		if (quoted) {
			if (char !== '"') cell += char
			else if (text[index + 1] === '"') {
				cell += '"'
				index += 1
			} else quoted = false
		} else if (char === '"' && cell.trim() === '') {
			quoted = true
			cell = ''
		} else if (char === delimiter) {
			row.push(cell.trim())
			cell = ''
		} else if (char === '\n') {
			row.push(cell.trim())
			rows.push(row)
			row = []
			cell = ''
		} else cell += char
	}
	if (cell !== '' || row.length > 0) rows.push([...row, cell.trim()])
	return rows
}

const countOf = (text: string, delimiter: string): number => text.split(delimiter).length - 1

export const readTable = (source: string): Table => {
	const text = source.replace(/^\uFEFF/, '').replace(/\r\n?/g, '\n')
	const rows = /<table\b/i.test(text)
		? readHtml(text)
		: splitLine(
				text,
				DELIMITERS.toSorted((a, b) => countOf(text, b) - countOf(text, a))[0] ?? ',',
			)
	return rows.filter((row) => row.some((cell) => cell !== ''))
}
