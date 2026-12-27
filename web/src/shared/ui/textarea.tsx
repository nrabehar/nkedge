import type { ComponentProps } from 'react'

import { cn } from '$/cn'

export const Textarea = ({ className, ...props }: ComponentProps<'textarea'>) => (
	<textarea
		className={cn(
			'min-h-24 w-full resize-y rounded-md border border-input bg-transparent px-2.5 py-2 text-sm leading-relaxed transition-colors outline-none placeholder:text-muted-foreground focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50 aria-invalid:border-destructive dark:bg-input/30',
			className,
		)}
		{...props}
	/>
)
