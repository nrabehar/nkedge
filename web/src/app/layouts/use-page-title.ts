import { useMatches } from '@tanstack/react-router'
import { useEffect } from 'react'

import { useAppCopy } from '@/app/locales'
import { env } from '$config/env'

export const usePageTitle = () => {
	const { titles } = useAppCopy()
	const matches = useMatches()
	const titleKey = matches.findLast((match) => match.staticData.titleKey)?.staticData.titleKey

	useEffect(() => {
		document.title = titleKey ? `${titles[titleKey]} · ${env.appName}` : env.appName
	}, [titleKey, titles])
}
