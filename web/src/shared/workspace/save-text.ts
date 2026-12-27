import { workspaceCopy as copy } from './copy'
import { documentName } from './document-names'
import type { SyncStatus } from './workspace-sync'

const isKnown = (reason: string): reason is keyof typeof copy.refused => reason in copy.refused

export const saveText = (status: SyncStatus): string => {
	switch (status.state) {
		case 'saved':
			return copy.saved
		case 'saving':
			return copy.saving
		case 'paused':
			return copy.paused
		case 'offline':
			return status.reason === 'device_full' ? copy.deviceFull : copy.offline
		case 'refused': {
			const reason =
				status.reason && isKnown(status.reason) ? status.reason : ('other' as const)
			return copy.refused[reason].replace('{name}', documentName(status.keys[0] ?? ''))
		}
	}
}
