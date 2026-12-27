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
