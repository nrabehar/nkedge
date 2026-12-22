import { Input } from '@ui/input'

import type { Labels } from '../api/library-admin-api'
import { LABEL_LANGUAGES } from '../engine/library-forms'
import { useAdminCopy } from '../locales'

interface LabelFieldsProps {
	labels: Labels
	onChange: (labels: Labels) => void
}

export const LabelFields = ({ labels, onChange }: LabelFieldsProps) => {
	const copy = useAdminCopy()
	return (
		<>
			{LABEL_LANGUAGES.map((language) => (
				<label key={language} className="flex flex-col gap-1 text-xs text-muted-foreground">
					{`${copy.library.fields.label} ${language.toUpperCase()}`}
					<Input
						className="w-44"
						value={labels[language] ?? ''}
						onChange={(event) =>
							onChange({ ...labels, [language]: event.target.value })
						}
					/>
				</label>
			))}
		</>
	)
}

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

export const NumberField = ({
	label,
	value,
	onChange,
}: {
	label: string
	value: number
	onChange: (value: number) => void
}) => (
	<label className="flex flex-col gap-1 text-xs text-muted-foreground">
		{label}
		<Input
			className="w-24"
			type="number"
			min={0}
			value={value}
			onChange={(event) => onChange(Math.max(0, Math.trunc(Number(event.target.value)) || 0))}
		/>
	</label>
)
