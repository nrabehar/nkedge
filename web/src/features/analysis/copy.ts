import type { Headline, Lean, Part, ProofOutcome } from './engine/reading'

const headlines: Record<Headline, { title: string; text: string }> = {
	strongBuy: {
		title: 'Strong buy',
		text: 'Most time frames point up, and this has worked before.',
	},
	buy: { title: 'Buy', text: 'More signs point up than down, and this has worked before.' },
	strongSell: {
		title: 'Strong sell',
		text: 'Most time frames point down, and this has worked before.',
	},
	sell: { title: 'Sell', text: 'More signs point down than up, and this has worked before.' },
	leanUp: {
		title: 'Leaning up',
		text: 'More signs point up than down. This is not a buy signal.',
	},
	leanDown: {
		title: 'Leaning down',
		text: 'More signs point down than up. This is not a sell signal.',
	},
	neutral: { title: 'No clear direction', text: 'The signs disagree. Doing nothing is fine.' },
	economyAgainst: {
		title: 'Stay out',
		text: 'The price and the economy point in opposite directions.',
	},
	news: { title: 'Wait', text: 'Important news is close. Prices can jump either way.' },
}

const parts: Record<Part, Record<'up' | 'down', string>> = {
	trend: { up: 'rising trend', down: 'falling trend' },
	momentum: { up: 'buyers are stronger', down: 'sellers are stronger' },
	structure: { up: 'higher highs and lows', down: 'lower highs and lows' },
	stretch: { up: 'fell too fast', down: 'rose too fast' },
}

const outcomes: Record<ProofOutcome, string> = {
	passed: 'Proven on past prices',
	losing: 'It lost money in the past',
	unclear: 'Not proven: it could be luck',
	few: 'Not enough past cases to judge',
}

export const analysisCopy = {
	title: 'Recommendation',
	panelTitle: 'Market analysis',
	headlines,
	parts,
	outcomes,
	failed: 'The analysis could not be loaded.',
	none: 'Not enough price history yet to analyse this market.',
	testing: 'Checking how this worked in the past…',
	incomplete: (codes: string) => `Not tested yet: history is missing for ${codes}.`,
	asOf: (when: string) => `Last price ${when}`,
	gauge: (title: string) => `${title}, from down on the left to up on the right`,
	down: 'Down',
	up: 'Up',
	proof: (rate: string, cases: string, horizon: string) =>
		`Right ${rate} of the time over ${cases} past cases, ${horizon} later.`,
	proofCost: { gain: 'It earned money after costs.', loss: 'It lost money after costs.' },
	proofPeriods: (good: number, all: number) => `Good in ${good} of ${all} periods.`,
	frames: 'By time frame',
	leans: { up: 'Up', down: 'Down', flat: 'Flat' } satisfies Record<Lean, string>,
	mixed: 'no strong sign',
	levels: 'Prices to watch',
	resistance: 'Ceiling',
	support: 'Floor',
	touches: (count: number) => (count === 1 ? 'touched once' : `touched ${count} times`),
	economy: 'Economy',
	economyStates: {
		aligned: 'It points the same way.',
		against: 'It points the other way.',
		neutral: 'It has no strong effect right now.',
		unproven: 'No proven effect on this market right now.',
	},
	newsUntil: (title: string, until: string) => `${title}, until ${until}`,
	open: 'See the full analysis',
	settings: {
		open: 'Recommendation rules',
		title: 'Recommendation rules',
		description: 'For experts. Each change is tested again on past prices.',
		save: 'Save and test',
		saved: 'Rules saved. The test on past prices is running.',
		frames: {
			label: 'Time frames read',
			hint: 'The shortest one sets the pace of the test.',
			frame: 'Candle length',
			weight: 'Weight',
			add: 'Add a time frame',
			error: 'Use each time frame once, with a weight from 0.1 to 10.',
		},
		weights: 'What counts, and how much',
		decision: 'When to speak up',
		test: 'Proof required',
		conflict:
			'Check the limits: a minimum is higher than its maximum, or every weight is zero.',
		numbers: {
			trend: { label: 'Trend', unit: 'weight' },
			momentum: { label: 'Strength of buyers and sellers', unit: 'weight' },
			structure: { label: 'Highs and lows', unit: 'weight' },
			stretch: { label: 'Moves that went too far', unit: 'weight' },
			leanAt: { label: 'Take a side from', unit: 'score', hint: 'From 0 (never sure) to 1.' },
			strongAt: { label: 'Call it strong from', unit: 'score' },
			minBias: {
				label: 'Economy can object from',
				unit: 'score',
				hint: '0 means the economy never objects.',
			},
			horizonBars: { label: 'Check the result after', unit: 'candles' },
			testDays: { label: 'Test on the last', unit: 'days' },
			retestHours: { label: 'Test again every', unit: 'hours' },
			minCases: { label: 'Past cases needed', unit: 'cases' },
			minTStat: { label: 'Lowest statistical strength', unit: 't-stat' },
			periods: { label: 'Split the past into', unit: 'periods' },
			minGoodPeriods: { label: 'Periods that must earn money', unit: 'periods' },
		},
	},
}
