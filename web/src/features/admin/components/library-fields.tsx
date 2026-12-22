import { Input } from '@ui/input'

interface FieldProps {
	label: string
	value: string
	width?: string
	disabled?: boolean
	onChange: (value: string) => void
}

export const TextField = ({ label, value, width = 'w-44', disabled, onChange }: FieldProps) => (
	<label className="flex flex-col gap-1 text-xs text-muted-foreground">
		{label}
		<Input
			className={width}
			value={value}
			disabled={disabled}
			onChange={(event) => onChange(event.target.value)}
		/>
	</label>
)
