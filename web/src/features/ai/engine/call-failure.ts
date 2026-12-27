export const CALL_FAILURES = [
	'unreachable',
	'key_refused',
	'rate_limited',
	'no_credit',
	'unknown_model',
	'bad_format',
	'provider_down',
	'rejected',
	'other',
] as const
export type CallFailure = (typeof CALL_FAILURES)[number]

const PASSING: ReadonlySet<CallFailure> = new Set(['unreachable', 'rate_limited', 'provider_down'])

export const mayPass = (failure: CallFailure): boolean => PASSING.has(failure)

const httpStatus = (error: string): number | undefined => {
	const found = /\bHTTP (\d{3})\b/.exec(error)?.[1]
	return found === undefined ? undefined : Number(found)
}

export const callFailure = (error: string): CallFailure => {
	const status = httpStatus(error)
	if (/json_validate|validate JSON|unreadable answer|unexpected reply/i.test(error))
		return 'bad_format'
	if (status === 402) return 'no_credit'
	if (status === 401 || status === 403) return 'key_refused'
	if (status === 429) return 'rate_limited'
	if (status === 404) return 'unknown_model'
	if (status !== undefined && status >= 500) return 'provider_down'
	if (status !== undefined && status >= 400) return 'rejected'
	if (/TIMEOUT|ECONN|ENOTFOUND|EAI_AGAIN|fetch failed|aborted/i.test(error)) return 'unreachable'
	return 'other'
}
