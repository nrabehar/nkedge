import { Field } from '@ui/field'
import { Input } from '@ui/input'
import { Select } from '@ui/select'

export const ChoiceField = <Value extends string>({
	label,
	hint,
	value,
	names,
	order,
	onChange,
}: {
	label: string
	hint?: string
	value: Value
	names: Readonly<Record<Value, string>>
	order: readonly Value[]
	onChange: (value: Value) => void
}) => (
	<Field label={label} hint={hint}>
		{(control) => (
			<Select
				{...control}
				value={value}
				onValueChange={(next) => {
					const chosen = order.find((one) => one === next)
					if (chosen !== undefined) onChange(chosen)
				}}
			>
				{order.map((one) => (
					<option key={one} value={one}>
						{names[one]}
					</option>
				))}
			</Select>
		)}
	</Field>
)

export const AmountField = ({
	label,
	hint,
	unit,
	value,
	error,
	onChange,
	onBlur,
}: {
	label: string
	hint?: string
	unit: string
	value: string
	error: string | undefined
	onChange: (value: string) => void
	onBlur?: () => void
}) => (
	<Field label={label} hint={hint} error={error}>
		{(control) => (
			<span className="flex items-center gap-2">
				<Input
					{...control}
					inputMode="decimal"
					autoComplete="off"
					value={value}
					className="w-28 text-right font-data"
					onChange={(event) => onChange(event.target.value)}
					onBlur={onBlur}
				/>
				{unit && <span className="text-sm text-muted-foreground">{unit}</span>}
			</span>
		)}
	</Field>
)
