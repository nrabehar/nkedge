import { cn } from '$/cn'

type SwitchProps = {
	checked: boolean
	label: string
	onChange: (checked: boolean) => void
	disabled?: boolean
}

export const Switch = ({ checked, label, onChange, disabled }: SwitchProps) => (
	<button
		type="button"
		role="switch"
		aria-checked={checked}
		aria-label={label}
		disabled={disabled}
		onClick={() => onChange(!checked)}
		className={cn(
			'relative inline-flex h-4.5 w-8 shrink-0 items-center rounded-full outline-none transition-colors duration-200 focus-visible:ring-2 focus-visible:ring-ring disabled:opacity-50',
			checked ? 'bg-up' : 'bg-input',
		)}
	>
		<span
			aria-hidden="true"
			className={cn(
				'size-3.5 rounded-full bg-background shadow-xs transition-transform duration-200 ease-(--ease-out-strong)',
				checked ? 'translate-x-4' : 'translate-x-0.5',
			)}
		/>
	</button>
)
