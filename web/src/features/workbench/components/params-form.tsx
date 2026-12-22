import { SOURCE_NAMES } from '@nkedge/script'
import type { ParamDefinition, Value } from '@nkedge/script'

import { Input } from '@ui/input'
import { Select } from '@ui/select'

import { RgbaInput } from './rgba-input'

type ParamsFormProps = {
	definitions: readonly ParamDefinition[]
	values: Readonly<Record<string, Value>>
	onChange: (name: string, value: Value) => void
}

const Control = ({
	definition,
	value,
	onChange,
}: {
	definition: ParamDefinition
	value: Value
	onChange: (value: Value) => void
}) => {
	const id = `param-${definition.name}`
	switch (definition.kind) {
		case 'bool':
			return (
				<input
					id={id}
					type="checkbox"
					checked={value === true}
					onChange={(event) => onChange(event.target.checked)}
					className="size-4 cursor-pointer accent-(--ring)"
				/>
			)
		case 'color':
			return (
				<RgbaInput
					id={id}
					label={definition.label}
					value={typeof value === 'number' ? value : 0}
					onChange={onChange}
				/>
			)
		case 'source':
		case 'choice': {
			const options = definition.kind === 'source' ? SOURCE_NAMES : (definition.options ?? [])
			return (
				<Select id={id} value={String(value)} onValueChange={(next) => onChange(next)}>
					{options.map((option) => (
						<option key={option} value={option}>
							{option}
						</option>
					))}
				</Select>
			)
		}
		case 'text':
			return (
				<Input
					id={id}
					value={String(value ?? '')}
					onChange={(event) => onChange(event.target.value)}
				/>
			)
		default:
			return (
				<Input
					id={id}
					type="number"
					value={typeof value === 'number' ? value : ''}
					min={definition.min}
					max={definition.max}
					step={definition.step ?? (definition.kind === 'int' ? 1 : 'any')}
					onChange={(event) => {
						const next = event.target.valueAsNumber
						if (!Number.isNaN(next)) onChange(next)
					}}
				/>
			)
	}
}

export const ParamsForm = ({ definitions, values, onChange }: ParamsFormProps) => (
	<div className="grid gap-3">
		{definitions.map((definition) => (
			<div key={definition.name} className="grid grid-cols-[1fr_9rem] items-center gap-3">
				<label
					htmlFor={`param-${definition.name}`}
					title={definition.tooltip}
					className="truncate text-sm"
				>
					{definition.label}
				</label>
				<div className="flex justify-end">
					<Control
						definition={definition}
						value={values[definition.name] ?? definition.defaultValue}
						onChange={(value) => onChange(definition.name, value)}
					/>
				</div>
			</div>
		))}
	</div>
)
