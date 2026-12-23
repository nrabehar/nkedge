export type Searchable = { label: string; keywords?: string }

const isWordStart = (text: string, index: number) => {
	const previous = text[index - 1]
	return (
		index === 0 || previous === ' ' || previous === '-' || previous === '/' || previous === '·'
	)
}

export const matchScore = (text: string, query: string): number => {
	const haystack = text.toLowerCase()
	const needle = query.trim().toLowerCase().replaceAll(/\s+/g, ' ')
	if (needle === '') return 0
	let score = 0
	let from = 0
	let previous = -2
	for (const char of needle) {
		if (char === ' ') continue
		const index = haystack.indexOf(char, from)
		if (index === -1) return -1
		score += 1 + (index === previous + 1 ? 3 : 0) + (isWordStart(haystack, index) ? 2 : 0)
		previous = index
		from = index + 1
	}
	return score - haystack.length / 100
}

export const rankCommands = <T extends Searchable>(items: readonly T[], query: string): T[] => {
	if (query.trim() === '') return [...items]
	return items
		.map((item) => ({
			item,
			score: Math.max(
				matchScore(item.label, query),
				item.keywords ? matchScore(`${item.label} ${item.keywords}`, query) - 1 : -1,
			),
		}))
		.filter((entry) => entry.score >= 0)
		.toSorted((a, b) => b.score - a.score)
		.map((entry) => entry.item)
}
