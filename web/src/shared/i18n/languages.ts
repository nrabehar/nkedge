export const LANGUAGES = ['en', 'fr'] as const

export type Language = (typeof LANGUAGES)[number]

export const DEFAULT_LANGUAGE: Language = 'en'

const STORAGE_KEY = 'language'

const isLanguage = (value: string | null): value is Language =>
	LANGUAGES.some((language) => language === value)

export const readStoredLanguage = (): Language => {
	try {
		const stored = localStorage.getItem(STORAGE_KEY)
		return isLanguage(stored) ? stored : DEFAULT_LANGUAGE
	} catch {
		return DEFAULT_LANGUAGE
	}
}

export const storeLanguage = (language: Language) => {
	try {
		localStorage.setItem(STORAGE_KEY, language)
	} catch {
		return
	}
}
