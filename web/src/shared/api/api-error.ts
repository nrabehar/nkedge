import { HttpError } from './http-client'

const bodyText = (error: unknown, key: string): string | undefined => {
	if (!(error instanceof HttpError)) return undefined
	const { body } = error
	if (typeof body !== 'object' || body === null || !(key in body)) return undefined
	const value: unknown = Reflect.get(body, key)
	return typeof value === 'string' ? value : undefined
}

export const apiErrorCode = (error: unknown): string | undefined => bodyText(error, 'code')

export const apiErrorDetail = (error: unknown): string | undefined => bodyText(error, 'detail')

export const isUnreachable = (error: unknown): boolean =>
	(error instanceof TypeError && /fetch|network|load failed/i.test(error.message)) ||
	(error instanceof HttpError && [502, 503, 504].includes(error.status))
