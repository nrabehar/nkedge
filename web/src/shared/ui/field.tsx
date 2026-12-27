import { useId, type ReactNode } from 'react'

import { cn } from '$/cn'

export type FieldControl = {
	id: string
	'aria-invalid': boolean
	'aria-describedby': string | undefined
}

type FieldProps = {
	label: ReactNode
	hint?: ReactNode
	error?: string | undefined
	action?: ReactNode
	className?: string
	children: (control: FieldControl) => ReactNode
}

export const Field = ({ label, hint, error, action, className, children }: FieldProps) => {
	const id = useId()
	const hintId = `${id}-hint`
	const errorId = `${id}-error`
	const described = [error ? errorId : null, hint ? hintId : null].filter(Boolean).join(' ')
	return (
		<div className={cn('flex min-w-0 flex-col gap-1.5', className)}>
			<div className="flex items-baseline justify-between gap-2">
				<label htmlFor={id} className="text-sm font-medium">
					{label}
				</label>
				{action}
			</div>
			{children({
				id,
				'aria-invalid': Boolean(error),
				'aria-describedby': described || undefined,
			})}
			{error && (
				<p id={errorId} role="alert" className="text-xs leading-relaxed text-destructive">
					{error}
				</p>
			)}
			{hint && (
				<p id={hintId} className="text-xs leading-relaxed text-muted-foreground">
					{hint}
				</p>
			)}
		</div>
	)
}
