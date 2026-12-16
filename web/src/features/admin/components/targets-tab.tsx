import { useState } from 'react'

import { Button } from '@ui/button'
import { toast } from '@ui/toast-manager'

import { adminApi } from '../api/admin-api'
import type { AdminTarget } from '../api/admin-api'
import { commonResolutions } from '../engine/provider-fields'
import {
	useAdminInstruments,
	useAdminMutation,
	useProviders,
	useSources,
	useTargets,
} from '../hooks/use-admin'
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

const flip = (set: ReadonlySet<string>, value: string) => {
	const next = new Set(set)
	if (next.has(value)) next.delete(value)
	else next.add(value)
	return next
}

const CreateTargets = () => {
	const copy = useAdminCopy()
	const instruments = useAdminInstruments()
	const sources = useSources()
	const providers = useProviders()
	const [detected, setDetected] = useState<readonly string[]>()
	const [ids, setIds] = useState<ReadonlySet<string>>(new Set())
	const [resolutions, setResolutions] = useState<ReadonlySet<string>>(new Set(['M1']))

	const create = useAdminMutation(adminApi.createTargets, {
		success: (result) => `${result.created} ${copy.targets.created}`,
	})

	const picked = (instruments.data ?? []).filter((item) => ids.has(item.id))
	const offered = commonResolutions(
		picked.map((item) => {
			const source = sources.data?.find((candidate) => candidate.name === item.source)
			return (
				providers.data?.find((provider) => provider.type === source?.provider)
					?.resolutions ?? []
			)
		}),
	)
	const first = picked[0]
	const firstSource = sources.data?.find((candidate) => candidate.name === first?.source)

	const detect = useAdminMutation((args: { id: string; symbol: string }) =>
		adminApi.detectResolutions(args.id, args.symbol),
	)

	const submit = () => {
		if (ids.size === 0 || resolutions.size === 0) {
			toast.error(copy.targets.pickInstrument)
			return
		}
		create.mutate(
			{ instrumentIds: [...ids], resolutions: [...resolutions] },
			{ onSuccess: () => setIds(new Set()) },
		)
	}

	return (
		<div className="flex flex-col gap-3 rounded-lg border p-3">
			<h2 className="text-sm font-semibold">{copy.targets.add}</h2>
			{instruments.data?.length === 0 && (
				<p className="text-sm text-muted-foreground">{copy.targets.noInstruments}</p>
			)}
			<ul className="grid max-h-48 grid-cols-2 gap-x-4 overflow-auto md:grid-cols-4">
				{(instruments.data ?? []).map((item) => (
					<li key={item.id}>
						<label className="flex cursor-pointer items-center gap-2 py-0.5 text-sm">
							<input
								type="checkbox"
								checked={ids.has(item.id)}
								onChange={() => {
									setIds(flip(ids, item.id))
									setDetected(undefined)
								}}
							/>
							<span className="font-mono">{item.symbol}</span>
							<span className="text-xs text-muted-foreground">{item.source}</span>
						</label>
					</li>
				))}
			</ul>
			<div className="flex flex-wrap items-end gap-3">
				<fieldset className="flex flex-wrap gap-2">
					<legend className="mb-1 text-xs text-muted-foreground">
						{copy.targets.resolutions}
					</legend>
					{offered.map((code) => {
						const unsupported = detected !== undefined && !detected.includes(code)
						return (
							<label
								key={code}
								className={`flex items-center gap-1 text-sm ${unsupported ? 'text-muted-foreground line-through opacity-60' : 'cursor-pointer'}`}
							>
								<input
									type="checkbox"
									disabled={unsupported}
									checked={resolutions.has(code) && !unsupported}
									onChange={() => setResolutions(flip(resolutions, code))}
								/>
								{code}
							</label>
						)
					})}
				</fieldset>
				<Button
					variant="outline"
					disabled={!first || !firstSource || detect.isPending}
					onClick={() => {
						if (!first || !firstSource) return
						detect.mutate(
							{ id: firstSource.id, symbol: first.symbol },
							{
								onSuccess: (codes) => {
									setDetected(codes)
									toast.success(
										`${codes.filter((code) => offered.includes(code)).length}/${offered.length} ${copy.targets.detectedFor} ${first.symbol}`,
									)
									setResolutions(
										new Set(
											[...resolutions].filter((code) => codes.includes(code)),
										),
									)
								},
							},
						)
					}}
				>
					{copy.targets.detect}
				</Button>
				<Button disabled={create.isPending} onClick={submit}>
					{copy.targets.create}
				</Button>
			</div>
		</div>
	)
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
			<CreateTargets />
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
									{target.since.getTime() <= 0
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
