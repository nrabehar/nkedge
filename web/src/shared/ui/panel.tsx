import type { ComponentProps, ReactNode } from 'react'

import { cn } from '$/cn'

export const Panel = ({ className, ...props }: ComponentProps<'section'>) => (
	<section
		className={cn(
			'bg-card border-border flex min-h-0 flex-col overflow-hidden rounded-lg border',
			className,
		)}
		{...props}
	/>
)

type PanelHeaderProps = {
	title: ReactNode
	children?: ReactNode
	className?: string
}

export const PanelHeader = ({ title, children, className }: PanelHeaderProps) => (
	<div
		className={cn(
			'border-border flex h-12 shrink-0 items-center gap-3 border-b px-4',
			className,
		)}
	>
		<h2 className="text-sm font-medium">{title}</h2>
		{children && <div className="ml-auto flex items-center gap-2">{children}</div>}
	</div>
)

export const PanelBody = ({ className, ...props }: ComponentProps<'div'>) => (
	<div className={cn('min-h-0 flex-1 overflow-auto', className)} {...props} />
)
