import { installCopy } from '@/shared/copy'
import { installApp, useInstallWay } from '$/install-app'

import { toast } from './toast-manager'

export const useInstall = (): (() => void) | undefined => {
	const way = useInstallWay()
	if (way === 'none') return undefined
	if (way === 'prompt') return () => void installApp()
	return () => {
		toast.info(installCopy.title, installCopy.share)
	}
}
