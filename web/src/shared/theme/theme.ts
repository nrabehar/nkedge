export const THEMES = ['light', 'dark', 'system'] as const

export type Theme = (typeof THEMES)[number]

const DEFAULT_THEME: Theme = 'dark'

export const THEME_STORAGE_KEY = 'nkedge-theme'

const DARK_QUERY = '(prefers-color-scheme: dark)'

export const readStoredTheme = (): Theme => {
	try {
		const stored = localStorage.getItem(THEME_STORAGE_KEY)
		return stored === 'light' || stored === 'dark' || stored === 'system'
			? stored
			: DEFAULT_THEME
	} catch {
		return DEFAULT_THEME
	}
}

export const storeTheme = (theme: Theme) => {
	try {
		localStorage.setItem(THEME_STORAGE_KEY, theme)
	} catch {
		return
	}
}

export const systemPrefersDark = () => matchMedia(DARK_QUERY).matches

export const subscribeSystemTheme = (onChange: () => void) => {
	const query = matchMedia(DARK_QUERY)
	query.addEventListener('change', onChange)
	return () => query.removeEventListener('change', onChange)
}

export const resolveDark = (theme: Theme) =>
	theme === 'dark' || (theme === 'system' && systemPrefersDark())

export const applyTheme = (theme: Theme) => {
	document.documentElement.classList.toggle('dark', resolveDark(theme))
}
