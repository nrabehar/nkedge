import type { ReactNode } from 'react'

import { env } from '$config/env'
import { Logo } from '@ui/logo'

export const AuthShell = ({
	title,
	description,
	children,
}: {
	title: string
	description?: ReactNode
	children: ReactNode
}) => (
	<main id="main" className="flex min-h-dvh items-center justify-center px-4 py-12">
		<div className="flex w-full max-w-sm flex-col gap-8">
			<div className="flex flex-col items-center gap-3 text-center">
				<Logo className="h-8 w-auto text-foreground" />
				<span className="text-sm font-medium text-muted-foreground">{env.appName}</span>
				<h1 className="text-2xl font-semibold tracking-tight">{title}</h1>
				{description && (
					<p className="text-sm text-balance text-muted-foreground">{description}</p>
				)}
			</div>
			{children}
		</div>
	</main>
)

export const Divider = ({ label }: { label: string }) => (
	<div className="flex items-center gap-3 text-xs text-muted-foreground">
		<span className="h-px flex-1 bg-border" />
		{label}
		<span className="h-px flex-1 bg-border" />
	</div>
)
