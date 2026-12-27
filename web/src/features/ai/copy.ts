import { AI_KINDS, type AiKind } from './api/ai-api'
import type { CallFailure } from './engine/call-failure'
import type { DraftError } from './engine/provider-draft'
import type { ProviderStatus } from './engine/provider-status'

const kinds: Record<AiKind, string> = {
	openai: 'OpenAI compatible',
	anthropic: 'Anthropic',
	gemini: 'Google Gemini',
}

const statuses: Record<ProviderStatus, string> = {
	off: 'Off',
	cooling: 'Cooling down',
	failing: 'Last call failed',
	unstable: 'Most calls failed today',
	ready: 'Ready',
	unused: 'Not used yet',
}

const draftErrors: Record<DraftError, string> = {
	name_required: 'Give the provider a name you will recognise.',
	name_taken: 'Another provider already uses this name.',
	base_url_invalid:
		'Use the full https address of the API, for example https://api.example.com/v1.',
	model_required: 'Pick the model to call. Load the list from the key to see what it can use.',
	key_required: 'Paste the API key from the provider console.',
	secret_required: 'Choose the vault secret that holds the key.',
	limit_invalid: 'Use a whole number above zero, or leave it empty for no limit.',
}

const failures: Record<CallFailure, string> = {
	unreachable: 'Could not reach the provider',
	key_refused: 'The provider refused the key',
	rate_limited: 'Rate limit reached',
	no_credit: 'No credit left at this provider',
	unknown_model: 'This model does not exist for this key',
	bad_format: 'The model answered in the wrong format',
	provider_down: 'The provider had a problem',
	rejected: 'The provider rejected the request',
	other: 'The call failed',
}

const purposes: Record<string, string> = {
	central_bank_tone: 'Reading central bank texts',
	test: 'Connection tests',
}

const purposeHints: Record<string, string> = {
	central_bank_tone:
		'Reads what central banks publish and says whether it points to higher or lower interest rates. This feeds “Central bank words” in every market analysis.',
	test: 'The checks you run from this page.',
}

const roles: Record<string, string> = {
	hedge: 'second try, the first was slow',
	retry: 'second try, the first failed',
}

const errors: Record<string, string> = {
	unknown_secret: 'That vault secret does not exist anymore.',
	provider_name_taken: 'Another provider already has this name.',
	recent_auth_required: 'Sign in again to store a new key, then retry.',
}

export const aiCopy = {
	kinds,
	statuses,
	draftErrors,
	purposes,
	failures,
	errors,
	nav: 'AI',
	genericError: 'Something went wrong. Try again.',
	page: {
		title: 'AI',
		description:
			'The AI only reads texts here. Prices, indicators and economic figures are computed with formulas, so everything keeps working without it.',
	},
	providers: {
		title: 'Providers',
		add: 'Add provider',
		emptyTitle: 'AI is optional',
		empty: 'Everything works without it. Add a provider to read the tone of central bank texts with a language model instead of the built-in word lists.',
		busy: (inFlight: number, slots: number) => `${inFlight} of ${slots} slots busy`,
		speed: (ms: number) => `usually ${ms < 1000 ? `${ms} ms` : `${(ms / 1000).toFixed(1)} s`}`,
		reliability: (share: number) => `${Math.round(share * 100)}% answered`,
		agreement: (share: number) => `${Math.round(share * 100)}% agreement`,
		quota: (share: number) => `${Math.round(share * 100)}% quota left`,
		liveLabel: (name: string) => `${name} right now`,
		test: 'Test',
		testing: 'Testing…',
		answered: (ms: number, model: string) => `Answered in ${ms} ms with ${model}`,
		failed: 'Did not answer',
		remove: 'Remove',
		removeTitle: (name: string) => `Remove ${name}?`,
		removeQuestion:
			'It is no longer called. Its key stays in the vault, where you can delete it.',
		removed: 'Provider removed.',
		edit: 'Edit',
		enabled: 'Use this provider',
		calls: (calls: number, failed: number) =>
			failed > 0 ? `${calls} calls today, ${failed} failed` : `${calls} calls today`,
		tokens: (tokens: string) => `${tokens} tokens`,
		shared: 'Shares its account with another provider, so both draw from the same limits.',
		cooling: (left: string) => `Rate limited, back in ${left}`,
		terms: 'Adding more keys from the same account never raises its quota, and opening several free accounts to dodge limits breaks every provider’s terms.',
	},
	form: {
		title: 'New provider',
		editTitle: (name: string) => `Edit ${name}`,
		editIntro: 'Test the model first. You can save once it answers.',
		save: 'Save',
		saved: 'Provider saved.',
		test: 'Test',
		testing: 'Testing…',
		testPassed: (model: string, ms: number) =>
			`${model} answered correctly in ${(ms / 1000).toFixed(1)} s. You can save.`,
		testFailed: (reason: string) => `This model cannot be used: ${reason}`,
		testLater: (reason: string) => `${reason}. Wait a moment, then test again.`,
		testFirst: 'Test this model before saving.',
		testFill: 'Fill in the key and the model, then test.',
		chooseModel: 'Choose a model',
		pickModel: 'Pick from the list',
		typeModel: 'Type a name',
		intro: 'Choose a model, test it, then add it.',
		pickPreset: 'Choose a provider to continue.',
		preset: 'Provider',
		getKey: 'Get a key',
		name: 'Name',
		kind: 'Format',
		baseUrl: 'API address',
		baseUrlHint: 'The address that ends before /chat/completions.',
		key: 'API key',
		keySources: { paste: 'Paste a key', saved: 'Use a saved secret' },
		keyHint: (secret: string) =>
			`Stored encrypted in the vault as ${secret}. It is never shown again.`,
		show: 'Show key',
		hide: 'Hide key',
		secret: 'Vault secret',
		pickSecret: 'Choose a secret',
		noSecrets: 'No secret in the vault yet. Paste a key instead.',
		model: 'Model',
		loadModels: 'Load models',
		loadingModels: 'Asking the provider…',
		modelsFound: (count: number) =>
			`${count} text models for this key. Some may still refuse: the test tells you.`,
		modelsNeedKey: 'Enter the key first, then load the models it can use.',
		modelsFailed: 'The provider refused the key or could not be reached.',
		advanced: 'Limits',
		account: 'Account',
		accountHint: 'Providers on the same account share its limits. Defaults to the name.',
		requestsPerMinute: 'Requests per minute',
		requestsPerDay: 'Requests per day',
		tokensPerMinute: 'Tokens per minute',
		tokensPerDay: 'Tokens per day',
		limitHint: 'Leave empty to rely on the provider’s own limit.',
		submit: 'Add',
		saving: 'Adding…',
		cancel: 'Cancel',
		created: 'Provider added.',
		fixFields: (count: number) =>
			count === 1 ? 'One field needs attention.' : `${count} fields need attention.`,
	},
	settings: {
		open: 'AI settings',
		title: 'AI settings',
		description: 'Changes apply to the next call.',
		saved: 'AI settings saved.',
		save: 'Save',
		conflict: 'A minimum cannot be higher than its maximum.',
		voters: 'Models asked',
		votersHint:
			'Several models are more reliable: their answers are combined. Each one uses its own quota.',
		voterCount: (count: number) =>
			count === 1 ? '1 model, fastest answer' : `${count} models`,
		who: 'Providers allowed',
		whoHint: 'Tick none to let any provider do it.',
		noProviders: 'Add a provider first.',
		advanced: 'Speed and pauses',
		numbers: {
			requestTimeoutSeconds: { label: 'Give up on an answer after', unit: 'seconds' },
			rateLimitPauseSeconds: {
				label: 'Pause after a rate limit',
				unit: 'seconds',
				hint: 'Used when the provider does not say how long to wait.',
			},
			outagePauseSeconds: { label: 'Pause after an outage', unit: 'seconds' },
			refusedKeyPauseMinutes: { label: 'Pause after a refused key', unit: 'minutes' },
			parallelCalls: {
				label: 'Calls at once per provider',
				unit: 'calls',
				hint: 'For providers without a limit per minute.',
			},
			maxParallelCalls: { label: 'Calls at once, at most', unit: 'calls' },
			raceMinSeconds: {
				label: 'Ask a second provider after',
				unit: 'seconds',
				hint: 'The first to answer wins.',
			},
			raceMaxSeconds: { label: 'And at the latest after', unit: 'seconds' },
			spareQuotaPercent: {
				label: 'Quota kept in reserve',
				unit: '%',
				hint: 'Below this, a provider no longer gives a second opinion.',
			},
		},
	},
	usage: {
		title: 'Usage today',
		description: 'What the AI was used for in the last 24 hours.',
		empty: 'The AI has not been used yet.',
		purpose: 'Feature',
		calls: 'Calls',
		failed: 'Failed',
		tokens: 'Tokens',
		last: 'Last call',
		all: 'All features',
		recent: 'Recent calls',
		noCalls: 'No call recorded.',
		onlyFailed: 'Only failures',
		noFailure: 'No failure in the last calls.',
		more: 'Show older calls',
		detailsHint: (provider: string, when: string) => `${provider}, ${when}`,
		raw: 'Answer from the provider',
		latency: (ms: number) => `${ms} ms`,
		strategy: 'How it asks',
		strategies: {
			fastest: 'Fastest answer',
			consensus: (voters: number) => `${voters} models, answers combined`,
		},
		roles,
		cancelled: 'Beaten by a faster answer',
	},
}

export const purposeHint = (purpose: string): string | undefined => purposeHints[purpose]

export const purposeName = (purpose: string): string => purposes[purpose] ?? purpose

export const kindName = (kind: string): string => {
	const known = AI_KINDS.find((item) => item === kind)
	return known ? kinds[known] : kind
}
