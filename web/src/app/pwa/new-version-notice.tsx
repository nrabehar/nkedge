import { useState } from 'react'

import { appCopy } from '@/app/copy'
import { Button } from '@ui/button'

import { openNewVersion, useVersionWaiting } from './new-version'

export const NewVersionNotice = () => {
	const waiting = useVersionWaiting()
	const [postponed, setPostponed] = useState<ServiceWorker>()
	const copy = appCopy.newVersion
	if (!waiting || postponed === waiting) return null

	return (
		<output className="fixed inset-x-4 bottom-[calc(4.5rem+env(safe-area-inset-bottom))] z-50 mx-auto flex max-w-md flex-wrap items-center gap-x-3 gap-y-2 rounded-xl border bg-popover px-4 py-3 text-sm text-popover-foreground shadow-lg sm:bottom-4">
			<p className="mr-auto min-w-0">{copy.text}</p>
			<Button size="sm" variant="ghost" onClick={() => setPostponed(waiting)}>
				{copy.later}
			</Button>
			<Button size="sm" onClick={() => void openNewVersion()}>
				{copy.reload}
			</Button>
		</output>
	)
}
