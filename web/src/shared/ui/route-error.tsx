import { IconLock } from '@tabler/icons-react'
import { useQueryErrorResetBoundary } from '@tanstack/react-query'
import { Link, useRouter, type ErrorComponentProps } from '@tanstack/react-router'
import { useEffect } from 'react'

import { isUnreachable } from '$api/api-error'
import { AccessDeniedError } from '$/access-denied'
import { commonCopy } from '@/shared/copy'
import { Button } from '@ui/button'

export const RouteError = ({ error }: ErrorComponentProps) => {
	const router = useRouter()
	const copy = commonCopy.error
	const { reset } = useQueryErrorResetBoundary()

	useEffect(() => {
		reset()
	}, [reset])

	if (error instanceof AccessDeniedError) {
		const { denied } = commonCopy
		return (
			<div
				role="alert"
				className="mx-auto flex max-w-xl flex-col items-start gap-4 px-4 py-16"
			>
				<IconLock aria-hidden="true" className="size-8 text-muted-foreground" />
				<h1 className="text-3xl font-semibold tracking-tight [font-stretch:112%]">
					{denied.title}
				</h1>
				<p className="text-pretty text-muted-foreground">
					{denied.needs(error.needs.join(denied.or))}
				</p>
				<Button asChild>
					<Link to="/">{denied.back}</Link>
				</Button>
			</div>
		)
	}

	const away = isUnreachable(error)
	return (
		<main
			role="alert"
			className="mx-auto flex min-h-dvh max-w-md flex-col items-center justify-center gap-4 px-6 text-center"
		>
			<h1 className="text-2xl font-semibold tracking-tight">
				{away ? copy.away : copy.title}
			</h1>
			<p className="text-muted-foreground">
				{away ? copy.awayHint : error instanceof Error ? error.message : copy.fallback}
			</p>
			<Button onClick={() => router.invalidate()}>{copy.retry}</Button>
		</main>
	)
}
