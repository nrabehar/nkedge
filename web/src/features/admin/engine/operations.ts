import type { BackupView, OperationsProblem, OperationsView } from '../api/operations-api'
import { operationsCopy as copy } from '../operations-copy'
import { formatBytes } from './storage'

type ProblemCode = keyof typeof copy.problems

const isKnown = (code: string): code is ProblemCode => code in copy.problems

export const formatSpan = (seconds: number): string => {
	if (seconds < 60) return 'less than a minute'
	if (seconds < 3600) return `${Math.round(seconds / 60)} min`
	if (seconds < 172_800) return `${Math.round(seconds / 3600)} h`
	return `${Math.round(seconds / 86_400)} days`
}

export const serviceName = (name: string): string => copy.names[name] ?? name

export const secondsSince = (moment: string | null, now: number): number =>
	moment === null ? 0 : Math.max(0, (now - Date.parse(moment)) / 1000)

export const lastGood = (backups: readonly BackupView[]): BackupView | undefined =>
	backups.find((backup) => backup.state === 'done')

export const isBackingUp = (backups: readonly BackupView[]): boolean =>
	backups.some((backup) => backup.state === 'requested' || backup.state === 'running')

export const describeProblem = (
	{ code, subject }: OperationsProblem,
	view: OperationsView,
	now: number,
): { title: string; hint: string } | undefined => {
	if (!isKnown(code)) return undefined
	const words = {
		subject:
			code === 'backup_failed'
				? (copy.reasons[subject ?? ''] ?? '')
				: serviceName(subject ?? ''),
		free: formatBytes(view.storage.diskFreeBytes),
		time: formatSpan(secondsSince(lastGood(view.backups)?.finishedAt ?? null, now)),
	}
	const fill = (text: string) =>
		text.replace(/\{(subject|free|time)\}/g, (_, key: keyof typeof words) => words[key]).trim()
	return { title: fill(copy.problems[code].title), hint: fill(copy.problems[code].hint) }
}
