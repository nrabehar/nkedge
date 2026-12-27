import { IconArrowLeft, IconChevronRight } from '@tabler/icons-react'
import { Fragment } from 'react'
import type { ReactNode } from 'react'

import { cn } from '$/cn'
import { useReturnPoint } from '$/return-point'

import { commonCopy as copy } from '@/shared/copy'

type PageHeaderProps = {
	title: ReactNode
	description?: ReactNode
	trail?: readonly ReactNode[]
	meta?: ReactNode
	actions?: ReactNode
}

const ReturnButton = () => {
	const point = useReturnPoint()
	if (!point) return null
	return (
		<button
			type="button"
			onClick={point.go}
			className="-ml-1.5 inline-flex w-fit cursor-pointer items-center gap-1.5 rounded-md px-1.5 py-1 text-sm text-muted-foreground transition-colors outline-none hover:bg-accent hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring"
		>
			<IconArrowLeft aria-hidden="true" className="size-4" />
			{copy.backTo(point.title)}
		</button>
	)
}

export const PageHeader = ({ title, description, trail, meta, actions }: PageHeaderProps) => (
	<header className="flex flex-col gap-2">
		<ReturnButton />
		{trail && trail.length > 0 && (
			<nav aria-label={copy.breadcrumb}>
				<ol className="flex flex-wrap items-center gap-1 text-sm text-muted-foreground">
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
				<h1 className="flex flex-wrap items-center gap-3 text-3xl font-semibold tracking-tight [font-stretch:112%]">
					{title}
				</h1>
				{description && (
					<p className="max-w-3xl text-pretty text-muted-foreground">{description}</p>
				)}
				{meta && (
					<div className="flex flex-wrap items-center gap-x-4 gap-y-1 pt-1 text-sm text-muted-foreground">
						{meta}
					</div>
				)}
			</div>
			{actions && <div className="flex flex-wrap items-center gap-2">{actions}</div>}
		</div>
	</header>
)

export const PageSection = ({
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
			<h2 className="text-lg font-semibold tracking-tight">{title}</h2>
			{actions && <div className="flex flex-wrap items-center gap-2">{actions}</div>}
		</div>
		{children}
	</section>
)

export const PageNotice = ({
	title,
	children,
	action,
}: {
	title?: ReactNode
	children: ReactNode
	action?: ReactNode
}) => (
	<div className="flex flex-col items-start gap-4 py-4 text-sm">
		<div className="flex max-w-xl flex-col gap-1.5">
			{title && <p className="text-lg font-medium tracking-tight">{title}</p>}
			<p className="leading-relaxed text-pretty text-muted-foreground">{children}</p>
		</div>
		{action && <div className="flex flex-wrap items-center gap-2">{action}</div>}
	</div>
)

export const PageTabs = ({ label, children }: { label: string; children: ReactNode }) => (
	<nav aria-label={label} className="no-scrollbar flex gap-1 overflow-x-auto border-b">
		{children}
	</nav>
)

export const pageTab = (current: boolean): string =>
	cn(
		'-mb-px flex items-center gap-2 border-b-2 px-3 py-2 text-sm whitespace-nowrap transition-colors outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-inset',
		current
			? 'border-foreground font-medium text-foreground'
			: 'border-transparent text-muted-foreground hover:text-foreground',
	)

export const PageLoading = () => (
	<div aria-busy="true" className="relative flex flex-col gap-2">
		<span className="sr-only">{copy.loading}</span>
		{[0, 1, 2].map((row) => (
			<div
				key={row}
				className="h-12 animate-pulse rounded-lg bg-muted motion-reduce:animate-none"
			/>
		))}
	</div>
)
