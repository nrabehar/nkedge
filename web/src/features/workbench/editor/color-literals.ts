export type ColorLiteral = { from: number; to: number; text: string }

const PATTERN = /#[0-9a-fA-F]{6}(?:[0-9a-fA-F]{2})?(?![0-9a-zA-Z_])/g

export const findColorLiterals = (text: string, offset = 0): ColorLiteral[] =>
	[...text.matchAll(PATTERN)].map((match) => ({
		from: offset + match.index,
		to: offset + match.index + match[0].length,
		text: match[0],
	}))

export const withPickedColor = (literal: string, picked: string): string =>
	`${picked.toUpperCase()}${literal.length === 9 ? literal.slice(7) : ''}`

export const swatchOf = (literal: string): string => literal.slice(0, 7)
