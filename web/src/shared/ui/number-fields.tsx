import { numberOf, type NumberField } from '$/number-draft'
import { Field } from '@ui/field'
import { Input } from '@ui/input'

import { commonCopy } from '@/shared/copy'

type NumberFieldsProps<Key extends string> = {
	fields: readonly NumberField<Key>[]
	draft: Readonly<Record<string, string>>
	words: Readonly<Record<Key, { label: string; hint?: string; unit: string }>>
	onChange: (key: Key, value: string) => void
}

export const NumberFields = <Key extends string>({
	fields,
	draft,
	words,
	onChange,
}: NumberFieldsProps<Key>) => (
	<div className="grid gap-x-6 gap-y-5 sm:grid-cols-2">
		{fields.map((field) => {
			const { label, hint, unit } = words[field.key]
			const text = draft[field.key] ?? ''
			return (
				<Field
					key={field.key}
					label={label}
					hint={hint}
					error={
						numberOf(field, text) === undefined
							? commonCopy.numberRange(field.min, field.max)
							: undefined
					}
				>
					{(control) => (
						<span className="flex items-center gap-2">
							<Input
								{...control}
								type="number"
								inputMode={(field.step ?? 1) === 1 ? 'numeric' : 'decimal'}
								min={field.min}
								max={field.max}
								step={field.step ?? 1}
								value={text}
								className="w-28 text-right font-data"
								onChange={(event) => onChange(field.key, event.target.value)}
							/>
							<span className="text-sm text-muted-foreground">{unit}</span>
						</span>
					)}
				</Field>
			)
		})}
	</div>
)
