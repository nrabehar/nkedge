import { HttpError } from './http-client'

export const apiErrorCode = (error: unknown): string | undefined => {
	if (!(error instanceof HttpError)) return undefined
	const { body } = error
	if (typeof body !== 'object' || body === null || !('code' in body)) return undefined
	return typeof body.code === 'string' ? body.code : undefined
}
