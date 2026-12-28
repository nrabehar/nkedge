import { formatDateTime } from '$/format-date'
import { DetailDialog } from '@ui/form-dialog'
import { Status, type StatusLevel } from '@ui/status'

import type { BackupView } from '../api/operations-api'
import { formatBytes } from '../engine/storage'
import { operationsCopy as copy } from '../operations-copy'

const LEVELS: Record<string, StatusLevel> = {
	requested: 'busy',
	running: 'busy',
	done: 'success',
	failed: 'critical',
}

const detailOf = (backup: BackupView): string => {
	if (backup.state === 'failed') return copy.reasons[backup.problem ?? ''] ?? ''
	const parts = [
		backup.bytes === null ? undefined : formatBytes(backup.bytes),
		backup.withMarketHistory ? undefined : copy.withoutPrices,
		backup.state === 'done' && !backup.available ? copy.removed : undefined,
	]
	return parts.filter(Boolean).join(', ')
}

export const BackupHistory = ({
	backups,
	onClose,
}: {
	backups: readonly BackupView[]
	onClose: () => void
}) => (
	<DetailDialog title={copy.history} description={copy.keyWarning} onClose={onClose}>
		{backups.length === 0 ? (
			<p className="text-sm text-muted-foreground">{copy.historyEmpty}</p>
		) : (
			<ul className="flex flex-col divide-y text-sm">
				{backups.map((backup) => (
					<li key={backup.id} className="grid grid-cols-[7rem_7rem_1fr] gap-3 py-2">
						<time dateTime={backup.requestedAt} className="tabular-nums">
							{formatDateTime(backup.startedAt ?? backup.requestedAt)}
						</time>
						<Status level={LEVELS[backup.state] ?? 'fine'}>
							{copy.backupStates[backup.state] ?? backup.state}
						</Status>
						<span className="text-muted-foreground">{detailOf(backup)}</span>
					</li>
				))}
			</ul>
		)}
	</DetailDialog>
)
