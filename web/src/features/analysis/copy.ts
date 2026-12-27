import type { ECONOMY_GROUPS, EconomyFactor, STYLES } from './api/analysis-api'
import type { Headline, Lean, Part, ProofOutcome } from './engine/reading'

const headlines: Record<Headline, { title: string; text: string }> = {
	strongBuy: {
		title: 'Strong buy',
		text: 'The rule in use points clearly up, and it has worked before.',
	},
	buy: { title: 'Buy', text: 'The rule in use points up, and it has worked before.' },
	strongSell: {
		title: 'Strong sell',
		text: 'The rule in use points clearly down, and it has worked before.',
	},
	sell: { title: 'Sell', text: 'The rule in use points down, and it has worked before.' },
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

const factors: Record<EconomyFactor, string> = {
	surprise: 'Economic figures',
	anticipation: 'Next inflation figures',
	rates: 'Interest rates',
	expectations: 'Expected rate moves',
	tone: 'Central bank words',
	risk: 'Market fear',
	geo: 'World tensions',
	positioning: 'Big traders',
	funding: 'Crypto funding',
}

const styles: Record<(typeof STYLES)[number], string> = {
	trend: 'follow the trend',
	breakout: 'follow a breakout',
	pullback: 'enter on a pause in the trend',
	reversal: 'go against moves that went too far',
	balanced: 'follow the average of all signs',
}

const groups: Record<(typeof ECONOMY_GROUPS)[number], string> = {
	news: 'economic figures',
	rates: 'interest rates',
	mood: 'fear and world tensions',
	crowd: 'big traders',
	banks: 'central bank words',
	everything: 'the whole economy',
}

export const ruleText = (
	style: (typeof STYLES)[number] | null,
	economy: (typeof ECONOMY_GROUPS)[number] | null,
): string => {
	if (style && economy) return `${styles[style]}, only when ${groups[economy]} agree`
	if (economy) return `follow ${groups[economy]}`
	return style ? styles[style] : ''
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
	frames: 'Price, by time frame',
	leans: { up: 'Up', down: 'Down', flat: 'Flat' } satisfies Record<Lean, string>,
	trendStrip: 'Trend',
	trendFrame: (frame: string, lean: string) => `${lean} over ${frame}. Show this timeframe.`,
	mixed: 'no strong sign',
	levels: 'Prices to watch',
	resistance: 'Ceiling',
	support: 'Floor',
	touches: (count: number) => (count === 1 ? 'touched once' : `touched ${count} times`),
	economy: 'Economy, effect on the price',
	pushes: { up: 'Pushes up', down: 'Pushes down', flat: 'No effect' } satisfies Record<
		Lean,
		string
	>,
	factors,
	noFactor: 'No economic data covers this market yet.',
	chip: { technical: 'Price', economy: 'Economy' },
	edge: {
		title: 'Automatic search',
		waiting: 'Looking for a rule that works on this market…',
		off: 'The first search has not run yet.',
		found: (rule: string) => `Rule in use: ${rule}.`,
		foundProof: (rate: string, cases: string) =>
			`On months it had never seen, it was right ${rate} of the time over ${cases} cases and earned money after costs.`,
		failed: (trials: number, rule: string, until: string) =>
			`${trials} rules tried. The best one (${rule}) worked until ${until}, then stopped working on the months it had never seen. It is not used.`,
		none: (trials: number) =>
			`${trials} rules tried, on prices and on the economy. None is strong enough to be more than luck.`,
		short: 'Not enough price history to search yet.',
		again: (when: string) => `Last search ${when}. It runs again on its own.`,
	},
	economyStates: {
		aligned: 'It points the same way.',
		against: 'It points the other way.',
		neutral: 'It has no strong effect right now.',
		unproven: 'For information: none of this has proven its effect on this market yet.',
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
		search: 'Automatic search for a rule',
		searchOn: 'Search on its own',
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
			searchDays: { label: 'Search in the last', unit: 'days' },
			unseenPercent: {
				label: 'Kept hidden for the final check',
				unit: '%',
				hint: 'The most recent part. The search never sees it.',
			},
			minUnseenCases: { label: 'Cases needed in the hidden part', unit: 'cases' },
			everyHours: { label: 'Search again every', unit: 'hours' },
		},
	},
}
