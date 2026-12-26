import { Input } from '@ui/input'

import type { ModelParams, ParamValue } from '../api/signals-api'
import type { ParamField } from '../engine/model-form'

type ParamInputsProps = {
	fields: readonly ParamField[]
	values: ModelParams
	onChange: (name: string, value: ParamValue) => void
}

const checkbox = 'size-4 cursor-pointer accent-(--ring)'

const ParamInput = ({
	field,
	value,
	onChange,
}: {
	field: ParamField
	value: ParamValue
	onChange: (value: ParamValue) => void
}) => {
	if (field.kind === 'bool') {
		return (
			<input
				type="checkbox"
				checked={value === true}
				onChange={(event) => onChange(event.target.checked)}
				className={checkbox}
			/>
		)
	}
	if (field.kind === 'number') {
		return (
			<Input
				type="number"
				step={field.integer ? 1 : 'any'}
				value={typeof value === 'number' ? value : ''}
				onChange={(event) => {
					const next = event.target.valueAsNumber
					onChange(Number.isFinite(next) ? next : null)
				}}
				className="font-data"
			/>
		)
	}
	return (
		<Input
			value={typeof value === 'string' ? value : ''}
			onChange={(event) => onChange(event.target.value)}
		/>
	)
}

export const ParamInputs = ({ fields, values, onChange }: ParamInputsProps) => (
	<div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
		{fields.map((field) => (
			<label
				key={field.name}
				className={
					field.kind === 'bool'
						? 'flex items-center gap-2 text-sm'
						: 'flex flex-col gap-1.5 text-sm'
				}
			>
				{field.label}
				<ParamInput
					field={field}
					value={values[field.name] ?? null}
					onChange={(value) => onChange(field.name, value)}
				/>
			</label>
		))}
	</div>
)
