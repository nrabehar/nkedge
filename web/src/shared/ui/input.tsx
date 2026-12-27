import * as React from 'react'
import { cn } from '$/cn'

const field =
	'h-8 w-full min-w-0 rounded-lg border border-input bg-transparent px-2.5 text-sm outline-none transition-colors placeholder:text-muted-foreground focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50 disabled:pointer-events-none disabled:opacity-50 aria-invalid:border-destructive aria-invalid:ring-destructive/20 dark:bg-input/30'

function Input({ className, type = 'text', ...props }: React.ComponentProps<'input'>) {
	return <input type={type} data-slot="input" className={cn(field, className)} {...props} />
}

export { Input, field as inputClass }
