import { useTranslation } from 'react-i18next'

import { i18n } from './instance'
import { LANGUAGES, storeLanguage } from './languages'
import type { Language } from './languages'

const changeLanguage = async (language: Language) => {
	await i18n.changeLanguage(language)
	storeLanguage(language)
	document.documentElement.lang = language
}

export const useLanguage = () => {
	const { i18n: instance } = useTranslation()
	const current = LANGUAGES.find((language) => language === instance.language) ?? LANGUAGES[0]

	return { current, change: changeLanguage, languages: LANGUAGES }
}
