import { Link } from '@tanstack/react-router'

import { useCommonCopy } from '@/shared/i18n'

export const NotFound = () => {
	const { notFound } = useCommonCopy()

	return (
		<main className="mx-auto flex min-h-dvh max-w-md flex-col items-center justify-center gap-4 px-6 text-center">
			<p className="text-sm font-semibold text-muted-foreground">404</p>
			<h1 className="text-2xl font-semibold tracking-tight">{notFound.title}</h1>
			<p className="text-muted-foreground">{notFound.text}</p>
			<Link
				to="/"
				className="focus-visible:outline-foreground rounded-sm text-sm font-medium text-foreground underline underline-offset-4 outline-offset-4 hover:no-underline focus-visible:outline-2 active:opacity-70"
			>
				{notFound.back}
			</Link>
		</main>
	)
}
