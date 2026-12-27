import { FACTORS, type Factor } from './api/fundamentals-api'
import type { Stance } from './engine/bias-format'

const factors: Record<Factor | 'combined', string> = {
	surprise: 'Data surprises',
	rates: 'Rate momentum',
	expectations: 'Policy pricing',
	risk: 'Risk regime',
	positioning: 'Crowded positioning',
	tone: 'Central bank tone',
	combined: 'Combined bias',
}

const stances: Record<Stance, string> = {
	strong_long: 'Strong long',
	lean_long: 'Leans long',
	neutral: 'No edge',
	lean_short: 'Leans short',
	strong_short: 'Strong short',
}

const errors: Record<string, string> = {
	invalid_bias_settings: 'A value is out of its allowed range.',
	gate_horizon_not_validated: 'The gate horizon must be one of the validated horizons.',
	unknown_secret: 'That vault secret does not exist. Create it under Secrets first.',
	provider_name_taken: 'Another provider already has this name.',
	ai_provider_failed: 'The provider did not answer correctly.',
}

export const factorName = (name: string): string => {
	if (name === 'combined') return factors.combined
	const factor = FACTORS.find((item) => item === name)
	return factor ? factors[factor] : name
}

export const fundamentalsCopy = {
	factors,
	stances,
	errors,
	genericError: 'Something went wrong. Try again.',
	panel: {
		title: 'Fundamentals',
		close: 'Close fundamentals',
		noInstrument: 'Open a chart to read its fundamental bias.',
		unmapped: 'This instrument has no currency or asset pair the engine can read.',
		failed: 'The bias could not be loaded.',
		pending: 'The engine has not published a bias yet.',
		gated: 'Every factor is held at zero until it proves itself out of sample. The bias stays neutral until then.',
		blackout: 'Entries paused',
		blackoutUntil: 'until',
		drivers: 'What moved it',
		releases: 'Next releases',
		noReleases: 'No medium or high impact release in the next 24 hours.',
		strength: 'Strength ladder',
		updated: 'Updated',
		actual: 'act',
		forecast: 'cons',
		previous: 'prev',
	},
	page: {
		title: 'Fundamentals',
		description:
			'Free macro sources, the bias they produce, the statistical gate that decides which factors count, and the AI providers used for central bank tone.',
	},
	sources: {
		title: 'Sources',
		description: 'Every source polls on its own pace and backs off on failures.',
		run: 'Run now',
		enabled: 'Enabled',
		failures: 'failures',
		lastSuccess: 'Last success',
		never: 'never',
		history: 'History from',
		series: 'series',
		ran: 'Scheduled to run now.',
	},
	validation: {
		title: 'Statistical gate',
		description:
			'Each factor is replayed over the past year using only what was public at the time, then compared with what prices did next. A factor counts only when its information coefficient, t statistic and walk-forward folds all clear the bar.',
		empty: 'The first validation runs a few seconds after the worker starts.',
		passed: 'passes',
		failed: 'held at zero',
		ic: 'IC',
		t: 't',
		hit: 'hit',
		samples: 'samples',
		factor: 'Factor',
		noData: 'Not measured yet',
	},
	settings: {
		title: 'Bias settings',
		weights: 'Factor weights',
		enforce: 'Hold unproven factors at zero',
		blackout: 'Release blackout',
		before: 'Minutes before',
		after: 'Minutes after',
		importance: 'Minimum impact',
		aiTone: 'Ask AI providers for a second reading of central bank tone',
		save: 'Save',
		saved: 'Bias settings saved.',
		reset: 'Discard changes',
	},
	ai: {
		title: 'AI providers',
		description:
			'Used only to read central bank documents. Providers are tried by priority and the next one takes over when one is rate limited. Keys from the same account share that account’s limits, so adding keys never raises a quota, and rotating free accounts to dodge limits breaks every provider’s terms.',
		empty: 'No provider yet. The lexicon reading works without any.',
		shared: 'Shares an account with another key: limits are pooled.',
		add: 'Add provider',
		name: 'Name',
		kind: 'Format',
		kinds: { openai: 'OpenAI compatible', anthropic: 'Anthropic', gemini: 'Google Gemini' },
		model: 'Model',
		baseUrl: 'Base URL (OpenAI compatible only)',
		apiKey: 'API key secret',
		apiKeyHint: 'Vault reference, for example {{secret:groq-key}}',
		account: 'Account',
		priority: 'Priority',
		requestsPerMinute: 'Requests per minute',
		tokensPerDay: 'Tokens per day',
		test: 'Test',
		tested: 'Provider answered.',
		remove: 'Remove',
		removed: 'Provider removed.',
		created: 'Provider added.',
		cooling: 'Cooling down',
		calls: 'calls today',
		failures: 'failed',
		enabled: 'Enabled',
		cancel: 'Cancel',
	},
	nav: 'Fundamentals',
}
