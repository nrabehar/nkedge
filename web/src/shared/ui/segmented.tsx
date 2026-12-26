import { cn } from '$/cn'

type SegmentedProps<Value extends string> = {
	label: string
	value: Value
	options: readonly { value: Value; label: string; badge?: number }[]
	onChange: (value: Value) => void
	className?: string
}

export const Segmented = <Value extends string>({
	label,
	value,
	options,
	onChange,
	className,
}: SegmentedProps<Value>) => {
	const index = Math.max(
		0,
		options.findIndex((option) => option.value === value),
	)
	return (
		<div
			role="tablist"
			aria-label={label}
			className={cn(
				'relative grid auto-cols-fr grid-flow-col rounded-md bg-muted p-0.5',
				className,
			)}
		>
			<span
				aria-hidden="true"
				className="absolute inset-y-0.5 left-0.5 rounded-[5px] bg-background shadow-xs transition-transform duration-200 ease-(--ease-out-strong)"
				style={{
					width: `calc((100% - 4px) / ${options.length})`,
					transform: `translateX(${index * 100}%)`,
				}}
			/>
			{options.map((option) => (
				<button
					key={option.value}
					type="button"
					role="tab"
					aria-selected={option.value === value}
					onClick={() => onChange(option.value)}
					className={cn(
						'relative z-10 flex items-center justify-center gap-1.5 rounded-[5px] px-2.5 py-1 text-xs font-medium outline-none transition-colors focus-visible:ring-2 focus-visible:ring-ring',
						option.value === value
							? 'text-foreground'
							: 'text-muted-foreground hover:text-foreground',
					)}
				>
					{option.label}
					{option.badge !== undefined && option.badge > 0 && (
						<span className="font-data text-[10px] tabular-nums text-muted-foreground">
							{option.badge}
						</span>
					)}
				</button>
			))}
		</div>
	)
}
