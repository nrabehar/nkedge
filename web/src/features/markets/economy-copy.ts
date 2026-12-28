import type { ReleaseKind } from './engine/release-kind'

type Explanation = { name: string; what: string; reaction: string }

const kinds: Record<ReleaseKind, Explanation> = {
	rate: {
		name: 'Interest rate decision',
		what: 'The central bank says what it costs to borrow its money. It is the strongest release of all.',
		reaction:
			'A higher rate than expected usually lifts the currency and weighs on gold and shares. A lower one does the opposite.',
	},
	inflation: {
		name: 'Inflation',
		what: 'How fast prices rise for people or for companies.',
		reaction:
			'Higher than expected makes a rate rise more likely, which usually lifts the currency and weighs on gold and shares.',
	},
	jobs: {
		name: 'Jobs',
		what: 'How many jobs were created, and how fast pay rises.',
		reaction: 'More jobs than expected shows a strong economy and usually lifts the currency.',
	},
	unemployment: {
		name: 'Unemployment',
		what: 'The share of people looking for work, or how many ask for help after losing a job.',
		reaction:
			'Here lower is better: a higher number than expected usually weighs on the currency.',
	},
	growth: {
		name: 'Growth',
		what: 'The size of everything a country makes, compared with before.',
		reaction: 'Stronger growth than expected usually lifts the currency and shares.',
	},
	consumers: {
		name: 'Spending of households',
		what: 'What people buy in shops, what they earn and what they spend.',
		reaction:
			'More spending than expected shows a strong economy and usually lifts the currency.',
	},
	surveys: {
		name: 'Company and household surveys',
		what: 'People and companies say how they see the coming months. Many are read against 50: above it means growth.',
		reaction: 'A better mood than expected usually lifts the currency and shares a little.',
	},
	factories: {
		name: 'Factories and orders',
		what: 'What factories make and what they are asked to make next.',
		reaction: 'More than expected usually lifts the currency a little.',
	},
	housing: {
		name: 'Housing',
		what: 'Homes built and sold, and their price.',
		reaction: 'It rarely moves prices much, unless it is far from what was expected.',
	},
	trade: {
		name: 'Trade with other countries',
		what: 'What a country sells abroad minus what it buys.',
		reaction: 'Selling more than expected usually helps the currency a little.',
	},
	energy: {
		name: 'Oil and gas stocks',
		what: 'How much oil or gas is stored.',
		reaction: 'It mostly moves oil. More stock than expected usually lowers its price.',
	},
	auction: {
		name: 'Government borrowing',
		what: 'A government borrows money and shows the interest it had to pay.',
		reaction: 'It rarely moves prices much.',
	},
	speech: {
		name: 'Speeches and minutes',
		what: 'Central bankers explain what they think. There is no figure to compare.',
		reaction:
			'Words hinting at higher rates usually lift the currency. The move can come at any moment of the speech.',
	},
	holiday: {
		name: 'Bank holiday',
		what: 'Banks are closed.',
		reaction: 'Fewer people trade, so prices are calmer but can jump on little.',
	},
	other: {
		name: 'Other release',
		what: 'A figure about the economy of this country.',
		reaction: 'What matters is the gap between the figure and what was expected.',
	},
}

export const economyCopy = {
	title: 'Economy',
	description: 'What is coming, what was published, and what it did to your markets.',
	tabs: { label: 'Sections', calendar: 'Calendar', news: 'Central bank news', guide: 'Guide' },
	failed: 'The calendar could not be loaded.',
	newsFailed: 'The news could not be loaded.',
	retry: 'Try again',
	week: {
		previous: 'Previous week',
		next: 'Next week',
		current: 'This week',
		range: (from: string, to: string) => `${from} to ${to}`,
	},
	importance: {
		label: 'Importance',
		big: 'Big',
		medium: 'Medium and big',
		all: 'All',
		levels: ['Unknown importance', 'Small', 'Medium', 'Big'] as const,
	},
	market: { label: 'Market concerned', all: 'All markets' },
	place: { label: 'Country', all: 'All countries' },
	columns: {
		time: 'Time',
		release: 'Release',
		expected: 'Expected',
		actual: 'Actual',
		previous: 'Previous',
	},
	pushes: {
		title: 'What the economy says today',
		up: 'Pushes up',
		down: 'Pushes down',
		none: 'The economy has no strong effect on your markets today.',
		unproven: 'For information: this effect has not been proven on past prices.',
	},
	today: 'Today',
	next: (title: string, wait: string) => `Next: ${title}, in ${wait}`,
	nextNow: (title: string) => `Now: ${title}`,
	wait: (wait: string) => `in ${wait}`,
	empty: {
		title: 'Nothing here this week',
		text: 'Choose another week, or show releases of lower importance.',
	},
	more: (count: number) => `Show all ${count}`,
	others: (count: number) => (count === 1 ? 'and 1 more figure' : `and ${count} more figures`),
	surprise: {
		above: 'Above expected',
		below: 'Below expected',
		equal: 'As expected',
	},
	strongest: (symbol: string, ratio: string) =>
		`${symbol} usually moves ${ratio} times as much as normal`,
	waiting: 'Not published yet',
	detail: {
		missing: 'This release could not be loaded.',
		for: (period: string) => `For ${period}`,
		meaning: 'What it is',
		usually: 'What usually happens',
		together: 'Published at the same time',
		effect: 'What it did to your markets',
		effectHint: (minutes: number) =>
			`Move in the ${minutes} minutes after each past release, compared with the same hours without news.`,
		noEffect: 'None of your markets is concerned.',
		few: (cases: number) =>
			cases === 0
				? 'No past case yet.'
				: cases === 1
					? 'Only 1 past case: too few to say.'
					: `Only ${cases} past cases: too few to say.`,
		moves: (range: string, ratio: string, cases: number) =>
			`Moves ${range}, ${ratio} times its usual move, over ${cases} cases.`,
		above: (rose: number, cases: number) =>
			`Rose ${rose} times out of ${cases} when above expected.`,
		below: (rose: number, cases: number) =>
			`Rose ${rose} times out of ${cases} when below expected.`,
		sidesFew: 'Too few surprises to say which way it goes.',
		history: 'Past releases',
		noHistory: 'No past release is stored yet.',
		date: 'Date',
		move: (symbol: string) => `${symbol} after`,
		moveOf: 'Show the move of',
		honest: 'Past reactions do not promise the next one.',
	},
	news: {
		hint: 'Texts published by the central banks, newest first.',
		empty: {
			title: 'No text yet',
			text: 'Texts appear here as soon as they are published.',
		},
		more: 'Show older texts',
		tones: {
			firm: 'Points to higher rates',
			neutral: 'Neutral',
			soft: 'Points to lower rates',
		},
		toneHint: 'Read automatically. It can be wrong.',
		opens: (source: string) => `${source}, opens in a new tab`,
	},
	guide: {
		hint: 'What each kind of release means, and what usually follows. What moves the price is the gap with what was expected, not the figure alone.',
	},
	kinds,
}
