import { isResolutionCode } from './resolutions'

const INTERVAL = /^(\d*)(t|s|m|min|h|d|w|mn|mo)$/
const UNITS: Readonly<Record<string, string>> = {
	t: 'T',
	s: 'S',
	m: 'M',
	min: 'M',
	h: 'H',
	d: 'D',
	w: 'W',
	mn: 'MN',
	mo: 'MN',
}

export const intervalOf = (word: string): string | undefined => {
	const match = INTERVAL.exec(word.toLowerCase())
	const unit = match ? UNITS[match[2] ?? ''] : undefined
	if (!match || !unit) return undefined
	const count = match[1] === '' ? 1 : Number(match[1])
	const code = `${unit}${String(count)}`
	return isResolutionCode(code) ? code : undefined
}

export type CommandQuery = { interval: string | undefined; words: string[] }

export const parseCommand = (query: string): CommandQuery => {
	const words: string[] = []
	let interval: string | undefined
	for (const word of query.trim().split(/\s+/).filter(Boolean)) {
		const code = interval === undefined ? intervalOf(word) : undefined
		if (code) interval = code
		else words.push(word)
	}
	return { interval, words }
}

export type Named = { id: string; name: string }

export const matchesWord = (item: Named, word: string): boolean => {
	const needle = word.toLowerCase()
	const short = item.id.split(':').at(-1)?.toLowerCase() ?? ''
	return (
		short === needle ||
		item.name
			.toLowerCase()
			.split(/[\s()/-]+/)
			.includes(needle)
	)
}

export const splitWords = <Item extends Named>(
	words: readonly string[],
	catalog: readonly Item[],
): { picked: Item[]; rest: string[] } => {
	const picked: Item[] = []
	const rest: string[] = []
	for (const word of words) {
		const found = catalog.find((item) => matchesWord(item, word))
		if (found && !picked.includes(found)) picked.push(found)
		else rest.push(word)
	}
	return { picked, rest }
}
