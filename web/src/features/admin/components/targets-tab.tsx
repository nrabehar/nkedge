import { Button } from '@ui/button'

import { adminApi } from '../api/admin-api'
import type { AdminTarget } from '../api/admin-api'
import { useAdminMutation, useTargets } from '../hooks/use-admin'
import { useAdminCopy } from '../locales'
import { ConfirmButton } from './confirm-button'

const formatLag = (seconds: number | null | undefined) => {
	if (seconds === null || seconds === undefined) return '—'
	if (seconds < 3600) return `${Math.round(seconds / 60)} min`
	if (seconds < 86_400) return `${(seconds / 3600).toFixed(1)} h`
	return `${(seconds / 86_400).toFixed(1)} d`
}

const day = (date: Date | null | undefined) => (date ? date.toISOString().slice(0, 10) : '—')

const STATE_TONE: Record<AdminTarget['state'], string> = {
	disabled: 'text-muted-foreground',
	pending: 'text-amber-600',
	backfilling: 'text-sky-600',
	lagging: 'text-orange-600',
	ok: 'text-emerald-600',
}

export const TargetsTab = () => {
	const copy = useAdminCopy()
	const targets = useTargets()

	const toggle = useAdminMutation(
		(args: { id: string; enabled: boolean }) =>
			adminApi.updateTarget(args.id, { enabled: args.enabled }),
		{ success: () => copy.common.updated },
	)
	const remove = useAdminMutation((id: string) => adminApi.deleteTarget(id), {
		success: () => copy.common.deleted,
	})

	return (
		<div className="flex flex-col gap-4">
			<div className="flex justify-end">
				<Button variant="outline" size="sm" onClick={() => void targets.refetch()}>
					{copy.common.refresh}
				</Button>
			</div>
			{targets.isPending ? (
				<p className="text-sm text-muted-foreground">{copy.common.loading}</p>
			) : (
				<table className="w-full text-sm">
					<thead className="text-left text-xs text-muted-foreground">
						<tr>
							<th className="py-1">{copy.targets.instrument}</th>
							<th>{copy.targets.resolution}</th>
							<th>{copy.targets.state}</th>
							<th>{copy.targets.coverage}</th>
							<th>{copy.targets.lag}</th>
							<th>
								<span className="sr-only">{copy.common.actions}</span>
							</th>
						</tr>
					</thead>
					<tbody>
						{(targets.data ?? []).map((target) => (
							<tr key={target.id} className="border-t">
								<td className="py-2">
									<span className="font-mono">{target.symbol}</span>{' '}
									<span className="text-xs text-muted-foreground">
										{target.source}
									</span>
								</td>
								<td>{target.resolution}</td>
								<td className={STATE_TONE[target.state]}>
									{copy.targets.states[target.state]}
								</td>
								<td className="text-muted-foreground">
									{target.since.getTime() <= 0 &&
									(target.state === 'ok' || target.state === 'lagging')
										? copy.targets.allHistory
										: day(target.coveredFrom)}{' '}
									→ {day(target.coveredTo)}
								</td>
								<td className="text-muted-foreground">
									{formatLag(target.lagSeconds)}
								</td>
								<td className="flex justify-end gap-1 py-1.5">
									<Button
										variant="outline"
										size="sm"
										onClick={() =>
											toggle.mutate({
												id: target.id,
												enabled: !target.enabled,
											})
										}
									>
										{target.enabled ? copy.common.disable : copy.common.enable}
									</Button>
									<ConfirmButton
										label={copy.common.delete}
										onConfirm={() => remove.mutate(target.id)}
									/>
								</td>
							</tr>
						))}
					</tbody>
				</table>
			)}
			{targets.data?.length === 0 && (
				<p className="text-sm text-muted-foreground">{copy.common.empty}</p>
			)}
		</div>
	)
}
