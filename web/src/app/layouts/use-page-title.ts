import { useMatches } from '@tanstack/react-router'
import { useEffect } from 'react'

import { appCopy } from '@/app/copy'
import { env } from '$config/env'

export const usePageTitle = () => {
	const titles = appCopy.titles
	const matches = useMatches()
	const titleKey = matches.findLast((match) => match.staticData.titleKey)?.staticData.titleKey

	useEffect(() => {
		document.title = titleKey ? `${titles[titleKey]} · ${env.appName}` : env.appName
	}, [titleKey, titles])
}
