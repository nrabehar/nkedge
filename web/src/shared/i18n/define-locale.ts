import { useTranslation } from 'react-i18next'

import { i18n } from './instance'
import { DEFAULT_LANGUAGE, LANGUAGES } from './languages'
import type { Language } from './languages'

const toLanguage = (value: string): Language =>
	LANGUAGES.find((language) => language === value) ?? DEFAULT_LANGUAGE

export const defineLocale = <Locale extends object>(
	namespace: string,
	resources: Record<Language, Locale>,
) => {
	for (const language of LANGUAGES) {
		i18n.addResourceBundle(language, namespace, resources[language], true, true)
	}

	return (): Locale => {
		const { i18n: instance } = useTranslation(namespace)
		return resources[toLanguage(instance.language)]
	}
}
