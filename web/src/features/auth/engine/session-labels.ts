export { describeAgent } from '$/describe-agent'

const METHOD_LABELS: Record<string, string> = {
	passkey: 'a passkey',
	device_key: 'device biometrics',
}

export const describeMethods = (methods: readonly string[]): string =>
	methods
		.map((method) =>
			method.startsWith('oauth:')
				? method.slice('oauth:'.length)
				: (METHOD_LABELS[method] ?? method),
		)
		.join(', ')
