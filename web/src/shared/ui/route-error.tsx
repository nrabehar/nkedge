import { useQueryErrorResetBoundary } from '@tanstack/react-query'
import { useRouter, type ErrorComponentProps } from '@tanstack/react-router'
import { useEffect } from 'react'

import { useCommonCopy } from '@/shared/i18n'
import { Button } from '@ui/button'

export const RouteError = ({ error }: ErrorComponentProps) => {
	const router = useRouter()
	const { error: copy } = useCommonCopy()
	const { reset } = useQueryErrorResetBoundary()

	useEffect(() => {
		reset()
	}, [reset])

	return (
		<main
			role="alert"
			className="mx-auto flex min-h-dvh max-w-md flex-col items-center justify-center gap-4 px-6 text-center"
		>
			<h1 className="text-2xl font-semibold tracking-tight">{copy.title}</h1>
			<p className="text-muted-foreground">
				{error instanceof Error ? error.message : copy.fallback}
			</p>
			<Button onClick={() => router.invalidate()}>{copy.retry}</Button>
		</main>
	)
}
