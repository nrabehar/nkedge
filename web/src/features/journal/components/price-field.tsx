import type { ReactNode } from 'react'

import { Field } from '@ui/field'
import { Input } from '@ui/input'

type PriceFieldProps = {
	label: string
	value: string
	hint?: ReactNode
	error?: string | undefined
	action?: ReactNode
	focusFirst?: boolean
	onChange: (value: string) => void
}

export const PriceField = ({
	label,
	value,
	hint,
	error,
	action,
	focusFirst = false,
	onChange,
}: PriceFieldProps) => (
	<Field label={label} hint={hint} error={error} action={action}>
		{(control) => (
			<Input
				{...control}
				{...(focusFirst ? { 'data-autofocus': true } : {})}
				inputMode="decimal"
				autoComplete="off"
				value={value}
				className="font-data"
				onChange={(event) => onChange(event.target.value)}
			/>
		)}
	</Field>
)

export const FieldAction = ({
	disabled,
	onClick,
	children,
}: {
	disabled?: boolean
	onClick: () => void
	children: ReactNode
}) => (
	<button
		type="button"
		disabled={disabled}
		onClick={onClick}
		className="rounded-sm text-xs text-muted-foreground underline decoration-border underline-offset-4 transition-colors outline-none hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring disabled:no-underline"
	>
		{children}
	</button>
)
