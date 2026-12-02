import { cn } from '$/cn'

import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from './select'

export type SelectOption<Value extends string> = {
	value: Value
	label: string
}

type OptionSelectProps<Value extends string> = {
	id?: string
	value: Value
	options: readonly SelectOption<Value>[]
	onValueChange: (value: Value) => void
	className?: string
	invalid?: boolean
	placeholder?: string
}

export const OptionSelect = <Value extends string>({
	id,
	value,
	options,
	onValueChange,
	className,
	invalid,
	placeholder,
}: OptionSelectProps<Value>) => {
	const select = (next: string) => {
		const match = options.find((option) => option.value === next)
		if (match) onValueChange(match.value)
	}

	return (
		<Select value={value} onValueChange={select}>
			<SelectTrigger id={id} aria-invalid={invalid} className={cn('w-full', className)}>
				<SelectValue placeholder={placeholder} />
			</SelectTrigger>
			<SelectContent position="popper" sideOffset={6}>
				{options.map((option) => (
					<SelectItem key={option.value} value={option.value}>
						{option.label}
					</SelectItem>
				))}
			</SelectContent>
		</Select>
	)
}
