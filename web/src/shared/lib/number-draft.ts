export type NumberField<Key extends string = string> = {
	key: Key
	min: number
	max: number
	step?: number
}

export type NumberDraft<Key extends string = string> = Readonly<Record<Key, string>>

export const numberOf = (field: NumberField, text: string): number | undefined => {
	const value = Number(text)
	if (text.trim() === '' || !Number.isFinite(value)) return undefined
	if ((field.step ?? 1) === 1 && !Number.isInteger(value)) return undefined
	return value >= field.min && value <= field.max ? value : undefined
}

export const numberDraftOf = <Key extends string>(
	fields: readonly NumberField<Key>[],
	values: Readonly<Record<Key, number>>,
): NumberDraft<Key> => {
	const draft = {} as Record<Key, string>
	for (const { key } of fields) draft[key] = String(values[key])
	return draft
}

export const numbersOf = <Key extends string>(
	fields: readonly NumberField<Key>[],
	draft: NumberDraft<Key>,
): Record<Key, number> | undefined => {
	const values = {} as Record<Key, number>
	for (const field of fields) {
		const value = numberOf(field, draft[field.key])
		if (value === undefined) return undefined
		values[field.key] = value
	}
	return values
}
