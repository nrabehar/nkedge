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

export const missingFields = (
	fields: readonly ProviderField[],
	values: Readonly<Record<string, string>>,
): string[] =>
	fields
		.filter((field) => field.required && (values[field.key] ?? '').trim() === '')
		.map((field) => field.key)

export const commonResolutions = (lists: readonly (readonly string[])[]): string[] => {
	const [first, ...rest] = lists
	if (!first) return []
	return first.filter((code) => rest.every((list) => list.includes(code)))
}

export const sinceDate = (value: string): Date | undefined => {
	const date = new Date(`${value}T00:00:00Z`)
	return Number.isNaN(date.getTime()) ? undefined : date
}
