export const phrasesOf = (text: string): string[] => [
	...new Set(
		text
			.split('\n')
			.map((line) => line.trim())
			.filter((line) => line !== ''),
	),
]

export const phrasesValid = (phrases: readonly string[]): boolean =>
	phrases.length >= 1 &&
	phrases.length <= 300 &&
	phrases.every((phrase) => phrase.length >= 2 && phrase.length <= 80)
