import { useId } from 'react'

import { cn } from '$/cn'

type ChoiceCardsProps<Value extends string> = {
	label: string
	value: Value | undefined
	options: readonly { value: Value; label: string; hint?: string }[]
	onChange: (value: Value) => void
	columns?: boolean
}

export const ChoiceCards = <Value extends string>({
	label,
	value,
	options,
	onChange,
	columns = false,
}: ChoiceCardsProps<Value>) => {
	const name = useId()
	return (
		<fieldset
			className={cn(
				'grid min-w-0 gap-2',
				columns && 'md:auto-cols-fr md:grid-flow-col md:gap-3',
			)}
		>
			<legend
				className={cn(
					'font-medium',
					columns ? 'pb-4 text-lg font-semibold tracking-tight' : 'pb-2 text-sm',
				)}
			>
				{label}
			</legend>
			{options.map((option) => (
				<label
					key={option.value}
					className="flex cursor-pointer items-start gap-3 rounded-lg border px-4 py-3 transition-colors hover:bg-muted/50 has-checked:border-foreground/50 has-checked:bg-muted/60 has-focus-visible:ring-2 has-focus-visible:ring-ring"
				>
					<input
						type="radio"
						name={name}
						value={option.value}
						checked={option.value === value}
						onChange={() => onChange(option.value)}
						className="peer sr-only"
					/>
					<span
						aria-hidden="true"
						className="mt-0.5 flex size-4 shrink-0 items-center justify-center rounded-full border border-muted-foreground/60 peer-checked:border-foreground peer-checked:[&>span]:bg-foreground"
					>
						<span className="size-2 rounded-full" />
					</span>
					<span className="flex min-w-0 flex-col gap-0.5">
						<span className="text-sm font-medium">{option.label}</span>
						{option.hint && (
							<span className="text-sm text-pretty text-muted-foreground">
								{option.hint}
							</span>
						)}
					</span>
				</label>
			))}
		</fieldset>
	)
}
