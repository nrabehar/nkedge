export interface ProviderField {
	key: string
	label: string
	secret: boolean
	required: boolean
}

export const secretReference = (name: string) => `{{secret:${name}}}`

export const secretNameOf = (value: string | undefined): string | undefined =>
	/^\{\{secret:([A-Za-z0-9_.-]+)\}\}$/.exec(value ?? '')?.[1]

export const buildConfig = (
	fields: readonly ProviderField[],
	values: Readonly<Record<string, string>>,
): Record<string, string> => {
	const config: Record<string, string> = {}
	for (const field of fields) {
		const value = (values[field.key] ?? '').trim()
		if (value === '') continue
		config[field.key] = field.secret ? secretReference(value) : value
	}
	return config
}

export const valuesOf = (
	fields: readonly ProviderField[],
	config: Readonly<Record<string, string>>,
): Record<string, string> =>
	Object.fromEntries(
		fields.flatMap((field) => {
			const value = config[field.key]
			if (value === undefined) return []
			return [[field.key, field.secret ? (secretNameOf(value) ?? '') : value]]
		}),
	)

export const missingFields = (
	fields: readonly ProviderField[],
	values: Readonly<Record<string, string>>,
): string[] =>
	fields
		.filter((field) => field.required && (values[field.key] ?? '').trim() === '')
		.map((field) => field.key)

export const freshSecretName = (
	source: string,
	field: string,
	taken: ReadonlySet<string>,
): string => {
	const stem = source
		.normalize('NFD')
		.replaceAll(/\p{M}/gu, '')
		.toLowerCase()
		.replaceAll(/[^a-z0-9]+/g, '-')
		.replaceAll(/^-+|-+$/g, '')
	const base = `${stem || 'source'}.${field}`
	let name = base
	for (let suffix = 2; taken.has(name); suffix += 1) name = `${base}-${suffix}`
	return name
}
