import { createInstance } from 'i18next'
import { initReactI18next } from 'react-i18next'

import { DEFAULT_LANGUAGE, readStoredLanguage } from './languages'

const initialLanguage = readStoredLanguage()

export const i18n = createInstance()

await i18n.use(initReactI18next).init({
	lng: initialLanguage,
	fallbackLng: DEFAULT_LANGUAGE,
	defaultNS: 'common',
	resources: {},
	interpolation: { escapeValue: false },
})

document.documentElement.lang = initialLanguage
