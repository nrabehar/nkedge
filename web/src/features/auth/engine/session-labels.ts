const BROWSERS: [string, RegExp][] = [
	['Edge', /Edg\//],
	['Opera', /OPR\//],
	['Firefox', /Firefox\//],
	['Chrome', /Chrome\//],
	['Safari', /Safari\//],
]

const SYSTEMS: [string, RegExp][] = [
	['iOS', /iPhone|iPad/],
	['Android', /Android/],
	['Windows', /Windows/],
	['macOS', /Macintosh/],
	['Linux', /Linux/],
]

export const describeAgent = (agent: string | null): string | null => {
	if (!agent) return null
	const browser = BROWSERS.find(([, pattern]) => pattern.test(agent))?.[0]
	const system = SYSTEMS.find(([, pattern]) => pattern.test(agent))?.[0]
	const parts = [browser, system].filter(Boolean)
	return parts.length > 0 ? parts.join(' on ') : null
}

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
