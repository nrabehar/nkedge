import { IconChevronRight } from '@tabler/icons-react'
import { Fragment } from 'react'
import type { ReactNode } from 'react'

import { adminCopy as copy } from '../copy'

type AdminHeaderProps = {
	title: ReactNode
	description?: ReactNode
	trail?: readonly ReactNode[]
	meta?: ReactNode
	actions?: ReactNode
}

export const AdminHeader = ({ title, description, trail, meta, actions }: AdminHeaderProps) => (
	<header className="flex flex-col gap-3">
		{trail && trail.length > 0 && (
			<nav aria-label={copy.breadcrumb}>
				<ol className="flex flex-wrap items-center gap-1 text-xs text-muted-foreground">
					{trail.map((crumb, index) => (
						<Fragment key={index}>
							<li className="[&_a]:rounded-sm [&_a]:hover:text-foreground [&_a]:focus-visible:ring-2 [&_a]:focus-visible:ring-ring [&_a]:focus-visible:outline-none">
								{crumb}
							</li>
							{index < trail.length - 1 && (
								<li aria-hidden="true">
									<IconChevronRight className="size-3" />
								</li>
							)}
						</Fragment>
					))}
				</ol>
			</nav>
		)}
		<div className="flex flex-wrap items-start justify-between gap-3">
			<div className="flex min-w-0 flex-col gap-1">
				<h1 className="flex flex-wrap items-center gap-2 text-3xl font-semibold tracking-tight">
					{title}
				</h1>
				{description && (
					<p className="max-w-3xl text-sm text-muted-foreground">{description}</p>
				)}
				{meta && (
					<div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-muted-foreground">
						{meta}
					</div>
				)}
			</div>
			{actions && <div className="flex flex-wrap items-center gap-2">{actions}</div>}
		</div>
	</header>
)

export const AdminSection = ({
	title,
	actions,
	children,
}: {
	title: ReactNode
	actions?: ReactNode
	children: ReactNode
}) => (
	<section className="flex flex-col gap-3">
		<div className="flex flex-wrap items-center justify-between gap-2">
			<h2 className="text-sm font-semibold">{title}</h2>
			{actions && <div className="flex flex-wrap items-center gap-2">{actions}</div>}
		</div>
		{children}
	</section>
)

export const AdminPanel = ({ children }: { children: ReactNode }) => (
	<div className="overflow-hidden rounded-lg border bg-card text-card-foreground">{children}</div>
)

export const AdminNotice = ({ children, action }: { children: ReactNode; action?: ReactNode }) => (
	<div className="flex flex-col items-center gap-3 rounded-lg border border-dashed px-6 py-10 text-center text-sm text-muted-foreground">
		<p className="max-w-md text-balance">{children}</p>
		{action}
	</div>
)

export const AdminLoading = () => (
	<div aria-busy="true" className="relative flex flex-col gap-2">
		<span className="sr-only">{copy.common.loading}</span>
		{[0, 1, 2].map((row) => (
			<div
				key={row}
				className="h-12 animate-pulse rounded-lg bg-muted motion-reduce:animate-none"
			/>
		))}
	</div>
)
