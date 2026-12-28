import type { ReactNode } from 'react'

export const Section = ({
	id,
	title,
	description,
	actions,
	children,
}: {
	id: string
	title: string
	description?: string
	actions?: ReactNode
	children: ReactNode
}) => (
	<section
		aria-labelledby={id}
		className="flex flex-col gap-3 border-t pt-6 first:border-t-0 first:pt-0"
	>
		<div className="flex flex-wrap items-start justify-between gap-3">
			<div className="flex flex-col gap-1">
				<h2 id={id} className="text-base font-semibold">
					{title}
				</h2>
				{description && (
					<p className="max-w-2xl text-sm text-muted-foreground">{description}</p>
				)}
			</div>
			{actions && <div className="flex flex-wrap items-center gap-2">{actions}</div>}
		</div>
		{children}
	</section>
)

export const Rows = ({ children }: { children: ReactNode }) => (
	<ul className="flex flex-col divide-y rounded-lg border">{children}</ul>
)

export const Row = ({
	title,
	meta,
	actions,
	children,
}: {
	title: ReactNode
	meta?: ReactNode
	actions?: ReactNode
	children?: ReactNode
}) => (
	<li className="flex flex-wrap items-center justify-between gap-3 px-4 py-3">
		<div className="flex min-w-0 flex-col gap-0.5">
			<div className="flex flex-wrap items-center gap-2 text-sm font-medium">{title}</div>
			{meta && (
				<div className="flex flex-wrap gap-x-3 gap-y-0.5 text-xs text-muted-foreground">
					{meta}
				</div>
			)}
		</div>
		{actions && <div className="flex items-center gap-1">{actions}</div>}
		{children && <div className="basis-full">{children}</div>}
	</li>
)

export const Empty = ({ children }: { children: ReactNode }) => (
	<p className="rounded-lg border border-dashed px-4 py-6 text-center text-sm text-muted-foreground">
		{children}
	</p>
)

export const Tag = ({ children }: { children: ReactNode }) => (
	<span className="rounded-md bg-muted px-1.5 py-0.5 text-[0.7rem] font-medium text-muted-foreground">
		{children}
	</span>
)
