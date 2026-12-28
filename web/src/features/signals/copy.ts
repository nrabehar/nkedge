const states: Record<string, string> = {
	pending: 'Pending',
	open: 'Open',
	closed: 'Closed',
	cancelled: 'Cancelled',
	withdrawn: 'Withdrawn',
	abandoned: 'Abandoned',
}

const reasons: Record<string, string> = {
	not_enough_history: 'Not enough history yet',
	too_few_trades: 'Too few trades',
	low_profit_factor: 'Gains too small compared with losses',
	deep_drawdown: 'Fell too deep on the way',
	unstable_folds: 'Lost money in too many periods',
	data_gap: 'Some prices are missing',
	missing_anchor: 'Price data moved under the track',
	not_reproducible: 'Results could not be reproduced',
	feeds_not_supported: 'Uses other symbols, which signals do not support',
	script_error: 'The script failed while running',
	compile_error: 'The script does not compile',
	not_a_strategy: 'The script is not a strategy',
	may_be_luck: 'Good so far, but could be luck',
	trial_lost: 'Lost money on trial',
}

const exits: Record<string, string> = {
	signal: 'Exit signal',
	stop: 'Stop hit',
	target: 'Target hit',
	trail: 'Trailing stop hit',
	reverse: 'Reversed',
	time: 'Time exit',
	halt: 'Halted',
	margin: 'Margin',
}

const errors: Record<string, string> = {
	model_name_taken: 'Another model already has this name.',
	invalid_signal_settings: 'A value is out of its allowed range.',
	resume_below_suspend: 'The resume level must be at least the suspend level.',
	live_min_trades_above_window: 'Live minimum signals cannot exceed the live window.',
	min_history_above_max_qualification: 'Minimum history cannot exceed the qualification window.',
	replay_above_qualification: 'The replay window cannot exceed the qualification window.',
	bad_request: 'Invalid input.',
	not_found: 'Not found.',
}

const stories: Record<string, Record<'long' | 'short', string>> = {
	'strategy-ma-cross': {
		long: 'The recent average price rose above the longer average: buyers are taking over.',
		short: 'The recent average price fell below the longer average: sellers are taking over.',
	},
	'strategy-rsi': {
		long: 'The price fell fast, then started to recover. The rule expects a rebound.',
		short: 'The price rose fast, then started to slip. The rule expects a pullback.',
	},
	'strategy-bollinger': {
		long: 'The price dropped below its usual range. The rule expects it to come back to its average.',
		short: 'The price jumped above its usual range. The rule expects it to come back to its average.',
	},
	'strategy-donchian': {
		long: 'The price passed its highest point of recent candles. The rule expects the rise to go on.',
		short: 'The price passed its lowest point of recent candles. The rule expects the fall to go on.',
	},
	'strategy-supertrend': {
		long: 'The trend just turned up. The rule follows it until it turns down.',
		short: 'The trend just turned down. The rule follows it until it turns up.',
	},
	'strategy-mtf-trend': {
		long: 'The short-term price turned up while the bigger trend is also up.',
		short: 'The short-term price turned down while the bigger trend is also down.',
	},
	'strategy-pullback-limit': {
		long: 'The trend is up and the price paused. The rule tries to buy the dip at a better price.',
		short: 'The trend is down and the price paused. The rule tries to sell the bounce at a better price.',
	},
	'strategy-breakout-stop': {
		long: 'The trend is up. The rule enters only if the price breaks above its recent high.',
		short: 'The trend is down. The rule enters only if the price breaks below its recent low.',
	},
}

const ruleStories: Record<string, string> = {
	'strategy-ma-cross':
		'Compares the recent average price with a longer one, and follows the side that takes over.',
	'strategy-rsi':
		'Waits for a rise or fall that went too far, and expects the price to come back.',
	'strategy-bollinger':
		'Waits for the price to leave its usual range, and expects it to come back.',
	'strategy-donchian': 'Follows the price when it passes its recent highest or lowest point.',
	'strategy-supertrend': 'Follows the trend, and changes side when the trend turns.',
	'strategy-mtf-trend':
		'Follows the price only when the short-term move and the bigger trend agree.',
	'strategy-pullback-limit': 'Waits for a pause in a trend to enter at a better price.',
	'strategy-breakout-stop': 'Enters in the direction of the trend once a recent limit breaks.',
}

export const signalsCopy = {
	stories,
	ruleStories,
	advice: { long: 'Buy', short: 'Sell' },
	bets: { long: 'Rise expected:', short: 'Fall expected:' },
	nav: 'Signals',
	sides: { long: 'Long', short: 'Short' },
	states,
	statuses: {
		qualifying: 'Testing',
		waiting: 'Waiting for history',
		rejected: 'Did not pass',
		live: 'Proven',
		trial: 'On trial',
		suspended: 'Suspended',
		failed: 'Failed',
		retired: 'Retired',
	},
	reasons,
	mayBeLuck: (certainty: string, required: string) =>
		`Good so far, but could be luck: certainty ${certainty} of ${required} needed`,
	exits,
	late: 'Late',
	lateHint: 'Published after its bar had already closed',
	revised: 'Revised',
	revisedHint: 'The engine corrected this signal after publishing it',
	macro: {
		aligned: 'With macro',
		against: 'Against macro',
		held: 'Held',
		blackout: 'Held for a release',
		alignedHint: 'The fundamental bias points the same way as this signal',
		againstHint: 'The fundamental bias points the other way',
		heldHint: 'Not published to traders because the fundamental filter blocked it',
		size: (factor: string) => `Suggested size ×${factor}`,
	},
	infinite: '∞',
	none: '—',
	panel: {
		title: 'Signals',
		close: 'Close signals',
		filter: 'Show signals',
		filters: { active: 'Active', all: 'All' },
		empty: 'No signals yet.',
		failed: 'Signals could not be loaded.',
		show: (symbol: string, resolution: string) => `Show ${symbol} ${resolution} on the chart`,
		entry: 'Entry',
		order: 'Order',
		stop: 'Stop',
		target: 'Target',
		exit: 'Exit',
		joined: (first: string, second: string) => `${first} · ${second}`,
		groups: { open: 'In position', pending: 'Orders resting' },
		stream: {
			off: 'Off',
			connecting: 'Connecting',
			live: 'Live',
			retrying: 'Reconnecting',
		},
		reward: (ratio: string) => `1 : ${ratio}`,
		rewardHint: 'Distance to target for each unit of distance to stop',
		ladder: (stop: string, entry: string, target: string) =>
			`Stop ${stop}, entry ${entry}, target ${target}`,
		explain: 'Why',
		explainOne: (symbol: string) => `Why this ${symbol} signal`,
		results: 'See results',
		trust: {
			proven: (count: number) => `${count} proven ${count === 1 ? 'rule' : 'rules'} at work`,
			testing: (done: number, total: number) => `Testing rules: ${done} of ${total}`,
			trial: (count: number) => `No rule proven yet, ${count} on trial`,
			none: 'No rule is proven yet',
		},
		quiet: 'No signal right now. New ones appear here on their own.',
	},
	page: {
		title: 'Signals',
		description:
			'A model runs a strategy on every market you collect. Each one is tested on past prices, then on new prices. Only proven ones give advice.',
		tabs: { models: 'Models', tracks: 'Markets under test', rules: 'Rules' },
	},
	readout: {
		live: 'Proven',
		markets: (count: number) => `across ${count} ${count === 1 ? 'market' : 'markets'}`,
		trial: 'On trial',
		testing: 'Under test',
		closed: 'Closed signals',
		winRate: 'Won',
	},
	models: {
		title: 'Models',
		add: 'New model',
		none: {
			title: 'Pick a strategy to run',
			text: 'A model is a strategy with its parameters and timeframes. Once created, it is tested on every collected market without you.',
		},
		noStrategy: {
			title: 'Signals start with a strategy',
			text: 'The script library has no strategy yet. Publish one there, then come back to run it on your markets.',
			action: 'Open the script library',
		},
		notRunnable: {
			title: 'No strategy can run yet',
			text: 'The library has strategies, but each has a problem to fix first.',
			action: 'Open the script library',
		},
		failed: 'The models could not be loaded.',
		deleteHint: 'Its tests are deleted too. The strategy itself stays in the library.',
		caption: 'Signal models',
		allResolutions: 'Every collected resolution',
		noTracks: 'Not tested yet',
		editOne: (name: string) => `Edit ${name}`,
		deleteOne: (name: string) => `Delete ${name}`,
		enableOne: (name: string) => `Enable ${name}`,
		created: 'Model created',
		saved: 'Model saved',
		deleted: 'Model deleted',
		hasSignals:
			'This model already published signals, so it cannot be deleted. Disable it instead.',
		disableInstead: 'Disable it',
	},
	form: {
		createTitle: 'New model',
		intro: 'It starts testing right after you create it. Nothing is published until a market passes.',
		incomplete: 'Pick a strategy and give the model a name.',
		editTitle: (name: string) => `Edit ${name}`,
		strategy: 'Strategy',
		pickStrategy: 'Pick a strategy',
		name: 'Name',
		resolutions: 'Resolutions',
		resolutionsHint: 'Leave all unchecked to trade every collected minute and hour resolution.',
		params: 'Parameters',
		noParams: 'This strategy has no parameter.',
		enabled: 'Enabled',
		fundamentals: 'Fundamental bias',
		fundamentalsHint:
			'Display shows the bias on each signal. Filter holds signals against the bias. Weight scales the suggested size with it.',
		mode: 'Use',
		modes: { off: 'Ignore', display: 'Display', filter: 'Filter', weight: 'Weight size' },
		minBias: 'Minimum bias to count',
		blackout: 'Pause entries around high impact releases',
		create: 'Create',
		save: 'Save',
		cancel: 'Cancel',
	},
	tracks: {
		title: 'Markets under test',
		noModel: {
			title: 'Nothing to test yet',
			text: 'Create a model first. Each market it runs on then appears here with its result.',
			action: 'Go to models',
		},
		waiting: {
			title: 'Tests are being prepared',
			text: 'Markets appear here once an enabled model meets collected prices.',
		},
		filter: 'Show markets',
		filters: {
			all: 'All',
			publishing: 'Proven',
			trial: 'On trial',
			testing: 'Testing',
			stopped: 'Did not pass',
			attention: 'To check',
		},
		noMatch: 'No market matches.',
		clear: 'Show all markets',
		failed: 'The markets could not be loaded.',
		search: 'Search a market or a strategy',
		caption: 'Markets under test',
		columns: {
			market: 'Market',
			strategy: 'Strategy',
			status: 'Status',
			result: 'Result on past prices',
			open: 'Details',
		},
		trades: (count: number) => `${count} ${count === 1 ? 'trade' : 'trades'}`,
		more: (count: number) => `Show ${count} more`,
		shown: (shown: number, all: number) => `${shown} of ${all}`,
		periods: (values: string) => `Result per period: ${values}`,
	},
	curve: {
		label: (from: string, to: string, end: string, low: string) =>
			`Result from ${from} to ${to}: ends at ${end}, lowest point ${low}`,
	},
	track: {
		close: 'Close',
		open: 'Open on the chart',
		meaning: {
			live: 'Proven. Its signals are published as advice.',
			trial: 'It passed the test on past prices, but among this many tests some pass by luck. It must now do well on new prices. Until then it gives no advice.',
			qualifying: 'It is waiting for its turn, or being tested on past prices now.',
			waiting: 'There are not enough past prices yet. The test starts on its own.',
			rejected: 'It gives no advice. It is tested again on its own later.',
			suspended:
				'It was proven, but its latest signals lost money. It publishes again only if it recovers.',
			failed: 'The test could not run.',
			retired: 'This market is no longer collected or its model is off.',
		} satisfies Record<string, string>,
		trial: 'Proof on new prices',
		trialCount: (done: number, needed: number) =>
			`${done} of ${needed} new results before the next check`,
		looksFor: 'What this rule does',
		market: 'This market now',
		test: 'Test on past prices',
		tested: (trades: number, span: string) =>
			`${trades} ${trades === 1 ? 'trade' : 'trades'} over ${span}, trading costs included.`,
		facts: {
			net: 'Total result',
			won: 'Trades won',
			hold: 'Usual time in a trade',
			cost: 'Spread counted each way, besides fees',
			periods: 'Result by period',
			sum: 'Sum of results',
		},
		of: (part: number, all: number) =>
			`${part} of ${all}${all > 0 ? ` (${Math.round((part / all) * 100)}%)` : ''}`,
		checksTitle: 'What it must prove',
		passed: 'Passed:',
		missed: 'Not passed:',
		checks: {
			trades: {
				title: 'Enough trades to judge',
				detail: (value: string, needed: string) => `${value} trades, ${needed} needed`,
			},
			profit: {
				title: 'Gains clearly above losses',
				detail: (value: string, needed: string) =>
					`${value} earned for each 1 lost, ${needed} needed`,
			},
			periods: {
				title: 'Good in most periods',
				detail: (value: string, needed: string) =>
					`${value} of periods earned money, ${needed} needed`,
			},
			drop: {
				title: 'No deep fall',
				detail: (value: string, needed: string) => `Worst fall ${value}, ${needed} at most`,
			},
			luck: {
				title: 'More than luck',
				detail: (value: string, needed: string) =>
					`Certainty ${value}, ${needed} needed for this many tests`,
			},
		},
		practice: 'Results on trial',
		live: 'Published results',
	},
	detail: {
		title: (words: string, symbol: string) => `${words} ${symbol}`,
		close: 'Close',
		note: 'I took this trade',
		noteHint: 'It goes to your journal with these prices filled in.',
		market: 'See the market',
		chart: 'See the chart',
		failed: 'The details could not be loaded.',
		practice: 'Trial result, never given as advice.',
		states: {
			pending: 'Waiting for its price',
			open: 'In progress',
			cancelled: 'Cancelled before it started',
			withdrawn: 'Withdrawn by the engine',
			abandoned: 'No longer followed',
		} as Record<string, string>,
		ended: (reason: string | undefined, held: string) =>
			reason ? `${reason}, after ${held}` : `after ${held}`,
		why: 'Why this signal',
		rule: (name: string, frame: string) => `Rule: ${name}, on candles of ${frame}.`,
		unknownStrategy:
			'This strategy has no plain explanation. Open it in the library to read it.',
		economy: 'Economy at that time, effect on the price',
		economyOff: 'This model does not look at the economy.',
		economyUnknown: 'No economic reading was stored with this signal.',
		heldForNews: (title: string) => `Held back: ${title} was close.`,
		aRelease: 'an important release',
		heldAgainst: 'Held back: the economy pointed the other way.',
		risk: 'Prices and risk',
		entry: 'Entry',
		stop: 'Stop',
		target: 'Target',
		noStop: 'None, the rule exits on its own',
		noTarget: 'None, the rule exits on its own',
		notStored: 'Not recorded',
		level: (price: string, distance: string) => `${price} (${distance})`,
		happened: 'What the price did',
		pathLabel: 'Price from entry to exit, with the entry, stop and target',
		best: 'Best moment',
		worst: 'Worst moment',
		releases: 'Economic news during this signal',
		noRelease: 'No important release.',
		releaseDue: (forecast: string) => `Expected ${forecast}`,
		releaseOut: (actual: string, forecast: string) =>
			`Came out at ${actual}, expected ${forecast}`,
		trust: 'How this rule did on past prices here',
		noTest: 'The test of this market is no longer stored.',
		facts: {
			trades: 'Past trades',
			won: 'Trades won',
			hold: 'Usual time in a trade',
			long: 'Most trades last',
		},
		upTo: (span: string) => `up to ${span}`,
	},
	results: {
		title: 'Signals',
		description: 'Advice given by the platform, and how it turned out.',
		manage: 'Manage the tests',
		trust: {
			proven: (proven: number, trial: number) =>
				`${proven} ${proven === 1 ? 'rule is proven and gives' : 'rules are proven and give'} advice.${trial > 0 ? ` ${trial} more on trial.` : ''}`,
			testing: (done: number, total: number) =>
				`Rules are being tested on past prices: ${done} of ${total} done. No advice until one is proven.`,
			trial: (trial: number, total: number) =>
				`${total} tests done, none proven yet. ${trial} ${trial === 1 ? 'looks good and is' : 'look good and are'} on trial with new prices. No advice until one is proven.`,
			none: (total: number) =>
				`${total} tests done, none passed. The platform keeps testing on its own and gives no advice meanwhile.`,
			empty: 'No rule is tested on your markets yet, so there is no advice.',
		},
		proof: {
			title: 'How a rule earns the right to give advice',
			steps: {
				tested: {
					title: 'tested',
					text: 'Each rule is replayed on years of past prices, one market at a time.',
				},
				trial: {
					title: 'on trial',
					text: 'Good on the past can be luck. These must now do well on new prices.',
				},
				proven: {
					title: 'proven',
					text: 'Only these give buy or sell advice.',
				},
			},
		},
		onTrial: {
			title: 'On trial now',
			hint: 'No money is at stake: the platform notes what each rule would have done. This is not advice.',
			past: (trades: number, net: string, wins: number | undefined) =>
				wins === undefined
					? `On past prices: ${trades} trades, ${net} in total.`
					: `On past prices: ${wins} of ${trades} trades won, ${net} in total.`,
		},
		alert: { add: 'Tell me when one arrives', active: 'You will be told' },
		noResultTitle: 'No result yet',
		noResultText:
			'Each closed signal will be listed here, good or bad, with what it earned or lost.',
		now: 'Right now',
		nothingNow: 'No advice right now. New ones appear here on their own.',
		past: 'How it turned out',
		kinds: { published: 'Advice given', practice: 'On trial' },
		kindHints: {
			published:
				'Every closed signal that was shown as advice, winners and losers. Costs are included.',
			practice:
				'Signals recorded on new prices to see if a rule is more than luck. They were never given as advice.',
		},
		emptyTitle: { published: 'No advice has closed yet', practice: 'No trial result yet' },
		emptyText: {
			published:
				'Advice starts once a rule is proven. Results then appear here, good or bad.',
			practice: 'Results appear here as soon as a rule on trial closes its first trade.',
		},
		curve: { published: 'Sum of all advice', practice: 'Sum of all trial results' },
		curveHint:
			'Each result is added to the previous ones, as if every trade had the same size.',
		oneResult: 'The curve starts with the second result.',
		sum: 'Sum of results',
		won: 'Trades won',
		average: 'Average per trade',
		drop: 'Worst fall on the way',
		few: (count: number) =>
			`Only ${count} ${count === 1 ? 'result' : 'results'}: too few to judge, it could be luck.`,
		held: (count: number, net: string) =>
			`${count} more held back because of the economy. ${count === 1 ? 'It' : 'Together they'} would have made ${net}.`,
		late: (count: number, net: string) =>
			`${count} came too late to follow and ${count === 1 ? 'is' : 'are'} not counted (${net}).`,
		breakdown: 'Where results come from',
		views: {
			markets: 'Market',
			strategies: 'Strategy',
			resolutions: 'Candle',
			sides: 'Direction',
		},
		wonOf: (wins: number, closed: number) => `${wins} of ${closed} won`,
		showAll: (count: number) => `Show all ${count}`,
		history: 'Each signal',
		endedAfter: (reason: string, held: string) => `${reason}, ${held}`,
		older: 'Show older signals',
	},
	settings: {
		title: 'Rules',
		description:
			'What a market must prove before its signals are published, and what makes it stop. Changes apply at the next test.',
		unsaved: (count: number) => `${count} ${count === 1 ? 'change' : 'changes'} not saved`,
		invalid: 'A value is missing or not a number.',
		save: 'Save rules',
		saved: 'Rules saved',
		reset: 'Undo changes',
		groups: {
			history: 'Data windows',
			qualification: 'Gates before publishing',
			live: 'Watch while live',
		},
		fields: {
			minHistoryBars: {
				label: 'Minimum history (bars)',
				help: 'A market waits until at least this many bars are collected before it is tested.',
			},
			maxQualificationBars: {
				label: 'Qualification window (bars)',
				help: 'The most recent bars used to test a market. Older bars are ignored.',
			},
			maxReplayBars: {
				label: 'Replay window (bars)',
				help: 'Bars replayed on each new bar to find the current signal. Must fit in the qualification window.',
			},
			folds: {
				label: 'Periods',
				help: 'The qualification window is cut into this many equal periods to check consistency.',
			},
			minTrades: {
				label: 'Minimum trades',
				help: 'A market with fewer trades is not judged: a few lucky trades prove nothing.',
			},
			minProfitFactor: {
				label: 'Minimum profit factor',
				help: 'Gross gains divided by gross losses, after costs. 1 means break-even.',
			},
			minProfitableFoldShare: {
				label: 'Profitable periods (share)',
				help: 'Share of periods that must end with a profit, from 0 to 1. 0.75 means 3 out of 4.',
			},
			maxDrawdownPercent: {
				label: 'Maximum drawdown (%)',
				help: 'The deepest fall from a peak allowed during the window.',
			},
			acceptedLuckyPasses: {
				label: 'Lucky passes accepted',
				help: 'Test enough markets and some look good by chance. This is how many lucky ones you accept over all tests. Lower is stricter: 0.1 means one in ten full rounds.',
			},
			requalifyAfterBars: {
				label: 'Requalify after (bars)',
				help: 'A qualified market is tested again after this many new bars.',
			},
			liveWindow: {
				label: 'Live window (signals)',
				help: 'Number of most recent closed signals used to judge a live market.',
			},
			liveMinTrades: {
				label: 'Live minimum signals',
				help: 'Closed signals needed in the live window before a market can be suspended or resumed.',
			},
			suspendBelowProfitFactor: {
				label: 'Suspend below profit factor',
				help: 'A live market whose recent profit factor falls under this stops publishing.',
			},
			resumeAboveProfitFactor: {
				label: 'Resume above profit factor',
				help: 'A suspended market publishes again once its recent profit factor reaches this.',
			},
		},
	},
	errors,
	genericError: 'Something went wrong.',
}
