import { IconX } from '@tabler/icons-react'

import { Button } from '@ui/button'
import { Input } from '@ui/input'
import { Select } from '@ui/select'

import { marketsCopy } from '../copy'
import {
	conditionOf,
	fieldsOf,
	type Choices,
	type ConditionDraft,
	type ConditionField,
} from '../engine/condition-fields'

const copy = marketsCopy.form

const FieldInput = ({
	field,
	value,
	invalid,
	onChange,
}: {
	field: ConditionField
	value: string
	invalid: boolean
	onChange: (value: string) => void
}) =>
	'options' in field ? (
		<Select aria-label={field.label} value={value} onValueChange={onChange} className="w-full">
			{field.options.map((option) => (
				<option key={option.value} value={option.value}>
					{option.label}
				</option>
			))}
		</Select>
	) : (
		<span className="flex items-center gap-2">
			<Input
				type="number"
				inputMode="decimal"
				aria-label={field.label}
				aria-invalid={invalid}
				min={field.min}
				max={field.max}
				step={field.step}
				value={value}
				className="min-w-0 text-right font-data"
				onChange={(event) => onChange(event.target.value)}
			/>
			<span className="shrink-0 text-sm text-muted-foreground">{field.unit}</span>
		</span>
	)

export const ConditionRow = ({
	draft,
	choices,
	onChange,
	onRemove,
}: {
	draft: ConditionDraft
	choices: Choices
	onChange: (draft: ConditionDraft) => void
	onRemove: () => void
}) => {
	const invalid = conditionOf(draft) === undefined
	const title = marketsCopy.kinds[draft.kind]
	return (
		<li className="flex flex-col gap-2 rounded-lg border px-3 py-2.5">
			<div className="flex items-center justify-between gap-2">
				<span className="text-sm font-medium">{title}</span>
				<Button
					type="button"
					variant="ghost"
					size="icon-sm"
					aria-label={`${copy.remove}: ${title}`}
					title={copy.remove}
					onClick={onRemove}
				>
					<IconX />
				</Button>
			</div>
			<div className="grid gap-2 empty:hidden sm:grid-cols-3">
				{fieldsOf(draft.kind, choices).map((field) => (
					<label key={field.key} className="flex min-w-0 flex-col gap-1">
						<span aria-hidden="true" className="text-xs text-muted-foreground">
							{field.label}
						</span>
						<FieldInput
							field={field}
							value={draft.values[field.key] ?? ''}
							invalid={invalid}
							onChange={(value) =>
								onChange({
									...draft,
									values: { ...draft.values, [field.key]: value },
								})
							}
						/>
					</label>
				))}
			</div>
			{invalid && (
				<p role="alert" className="text-xs text-destructive">
					{copy.invalid}
				</p>
			)}
		</li>
	)
}
