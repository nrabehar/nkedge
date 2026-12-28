const WORDS: readonly (readonly [RegExp, string])[] = [
	[/^CFTC (.+?) Non-Commercial Net Positions$/i, 'Bets of big traders on $1'],
	[/^(.*Auction)\b.*$/i, '$1'],
	[/\b(?:yoy|y\/y)\b/gi, 'over a year'],
	[/\b(?:mom|m\/m)\b/gi, 'over a month'],
	[/\b(?:qoq|q\/q)\b/gi, 'over a quarter'],
	[/\b(?:s\.a\.?|n\.s\.a\.?)(?=\s|$)/gi, ''],
	[/\b(?:adv|prel|flash|2nd est)\b/gi, '(early figure)'],
	[/\bfinal$/i, '(final figure)'],
	[/\bNon[- ]?Farm Payrolls\b/gi, 'Jobs created (Non Farm Payrolls)'],
	[/\bPMI\b/g, 'company survey (PMI)'],
	[/\bCPI\b/g, 'consumer prices (CPI)'],
	[/\bPPI\b/g, 'producer prices (PPI)'],
	[/\bGDP(?: Growth(?: Rate)?)?\b/g, 'growth of the economy (GDP)'],
]

export const releaseName = (title: string): string => {
	const name = WORDS.reduce((text, [pattern, word]) => text.replace(pattern, word), title)
		.replaceAll(/\s+/g, ' ')
		.trim()
	return name.charAt(0).toUpperCase() + name.slice(1)
}
