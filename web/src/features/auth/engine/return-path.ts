const hasControl = (value: string): boolean => {
	for (let index = 0; index < value.length; index += 1) {
		if (value.charCodeAt(index) < 32) return true
	}
	return false
}

export const safeReturnPath = (value: unknown): string => {
	if (typeof value !== 'string' || !value.startsWith('/') || value.startsWith('//')) return '/'
	if (value.includes('\\') || hasControl(value)) return '/'
	if (value === '/login' || value.startsWith('/login?') || value.startsWith('/login/')) return '/'
	return value
}
