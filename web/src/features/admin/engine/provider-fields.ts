export const PROVIDERS = ['capital', 'oanda'] as const
export type Provider = (typeof PROVIDERS)[number]

export const ENVIRONMENTS = ['demo', 'live'] as const

export const TARGET_RESOLUTIONS = ['M1', 'M5', 'M15', 'M30', 'H1', 'H4', 'D1', 'W1'] as const

export type FieldKey = 'apiKey' | 'identifier' | 'password' | 'accountId' | 'token'

export interface ProviderField {
	key: FieldKey
	secret: boolean
}

export const PROVIDER_FIELDS: Record<Provider, readonly ProviderField[]> = {
	capital: [
		{ key: 'apiKey', secret: true },
		{ key: 'identifier', secret: true },
		{ key: 'password', secret: true },
	],
	oanda: [
		{ key: 'accountId', secret: false },
		{ key: 'token', secret: true },
	],
}

export const secretReference = (name: string) => `{{secret:${name}}}`

export const secretNameOf = (value: string | undefined): string | undefined =>
	/^\{\{secret:([A-Za-z0-9_.-]{1,60})\}\}$/.exec(value ?? '')?.[1]

export const buildConfig = (
	provider: Provider,
	values: Readonly<Record<string, string>>,
): Record<string, string> => {
	const config: Record<string, string> = {}
	for (const field of PROVIDER_FIELDS[provider]) {
		const value = (values[field.key] ?? '').trim()
		if (value === '') continue
		config[field.key] = field.secret ? secretReference(value) : value
	}
	return config
}

export const missingFields = (
	provider: Provider,
	values: Readonly<Record<string, string>>,
): string[] =>
	PROVIDER_FIELDS[provider]
		.filter((field) => (values[field.key] ?? '').trim() === '')
		.map((field) => field.key)

export const sinceDate = (value: string): Date | undefined => {
	const date = new Date(`${value}T00:00:00Z`)
	return Number.isNaN(date.getTime()) ? undefined : date
}

export const parseSymbols = (value: string): string[] => [
	...new Set(
		value
			.split(/[\s,;]+/)
			.map((symbol) => symbol.trim())
			.filter((symbol) => symbol !== ''),
	),
]
