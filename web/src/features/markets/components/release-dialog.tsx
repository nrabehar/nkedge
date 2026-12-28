import { Link } from '@tanstack/react-router'
import { useState, type ReactNode } from 'react'

import { cn } from '$/cn'
import { useNow } from '$/use-now'
import { DetailDialog } from '@ui/form-dialog'
import { PageLoading } from '@ui/page-layout'
import { Select } from '@ui/select'
import { Status } from '@ui/status'

import type { Release, ReleaseDetail, ReleaseEffect } from '../api/economy-api'
import { economyCopy } from '../economy-copy'
import { figureText } from '../engine/calendar'
import { sizeText } from '../engine/numbers'
import { releaseKind } from '../engine/release-kind'
import { releaseName } from '../engine/release-name'
import { placeOf } from '../engine/words'
import { useRelease } from '../hooks/use-economy'
import { ChangeText } from './market-facts'
import { ImportanceMark, SurpriseText } from './release-marks'

const copy = economyCopy.detail
const columns = economyCopy.columns
const moment = new Intl.DateTimeFormat('en-GB', {
	weekday: 'long',
	day: 'numeric',
	month: 'long',
	hour: '2-digit',
	minute: '2-digit',
})
const shortDay = new Intl.DateTimeFormat('en-GB', {
	day: '2-digit',
	month: 'short',
	year: 'numeric',
})
const HISTORY = 12
const MIN_SIDE = 5

const Figures = ({ release }: { release: Release }) => {
	const now = useNow(30_000)
	return (
		<dl className="grid grid-cols-3 gap-3 rounded-lg border p-4">
			{(['actual', 'expected', 'previous'] as const).map((key) => (
				<div key={key}>
					<dt className="text-xs text-muted-foreground">{columns[key]}</dt>
					<dd className="font-data text-lg tabular-nums">
						{figureText(release[key], release.unit)}
					</dd>
					{key === 'actual' && (
						<dd>
							{release.surprise ? (
								<SurpriseText surprise={release.surprise} />
							) : (
								Date.parse(release.scheduledAt) > now && (
									<span className="text-xs text-muted-foreground">
										{economyCopy.waiting}
									</span>
								)
							)}
						</dd>
					)}
				</div>
			))}
		</dl>
	)
}

const EffectRow = ({ effect, minCases }: { effect: ReleaseEffect; minCases: number }) => {
	const { stats } = effect
	const enough = stats && stats.cases >= minCases
	const sides = enough
		? [
				stats.above.cases >= MIN_SIDE && copy.above(stats.above.rose, stats.above.cases),
				stats.below.cases >= MIN_SIDE && copy.below(stats.below.rose, stats.below.cases),
			].filter((text) => text !== false)
		: []
	return (
		<li className="grid gap-x-4 gap-y-0.5 py-2 text-sm sm:grid-cols-[8rem_minmax(0,1fr)]">
			<Link
				to="/markets/$marketId"
				params={{ marketId: effect.instrumentId }}
				className="w-fit rounded-sm font-medium outline-none hover:underline focus-visible:ring-2 focus-visible:ring-ring"
			>
				{effect.name}
			</Link>
			<span className="flex flex-col">
				<span className={cn(!enough && 'text-muted-foreground')}>
					{enough
						? copy.moves(sizeText(stats.range), stats.ratio.toFixed(1), stats.cases)
						: copy.few(stats?.cases ?? 0)}
				</span>
				{enough && (
					<span className="text-muted-foreground">
						{sides.length > 0 ? sides.join(' ') : copy.sidesFew}
					</span>
				)}
			</span>
		</li>
	)
}

const PastReleases = ({ detail }: { detail: ReleaseDetail }) => {
	const [picked, setPicked] = useState(detail.effects[0]?.instrumentId)
	const effect = detail.effects.find(({ instrumentId }) => instrumentId === picked)
	const moves = new Map(effect?.last.map((move) => [move.at, move.move]))
	if (detail.history.length === 0)
		return <p className="text-sm text-muted-foreground">{copy.noHistory}</p>
	return (
		<div className="flex flex-col gap-2">
			{detail.effects.length > 1 && (
				<label className="flex items-center gap-2 text-sm text-muted-foreground">
					{copy.moveOf}
					<Select
						aria-label={copy.moveOf}
						value={picked ?? ''}
						onValueChange={setPicked}
						className="w-44 text-foreground"
					>
						{detail.effects.map((item) => (
							<option key={item.instrumentId} value={item.instrumentId}>
								{item.name}
							</option>
						))}
					</Select>
				</label>
			)}
			<div className="overflow-x-auto rounded-lg border">
				<table className="w-full text-sm">
					<thead className="border-b text-xs text-muted-foreground">
						<tr>
							<th scope="col" className="px-3 py-2 text-left font-medium">
								{copy.date}
							</th>
							<th scope="col" className="px-3 py-2 text-right font-medium">
								{columns.actual}
							</th>
							<th scope="col" className="px-3 py-2 text-right font-medium">
								{columns.expected}
							</th>
							{effect && (
								<th scope="col" className="px-3 py-2 text-right font-medium">
									{copy.move(effect.symbol)}
								</th>
							)}
						</tr>
					</thead>
					<tbody className="divide-y">
						{detail.history.slice(0, HISTORY).map((past) => (
							<tr key={past.id}>
								<td className="px-3 py-1.5 whitespace-nowrap">
									{shortDay.format(new Date(past.scheduledAt))}
								</td>
								<td className="px-3 py-1.5 text-right font-data tabular-nums">
									{figureText(past.actual, past.unit)}
								</td>
								<td className="px-3 py-1.5 text-right font-data text-muted-foreground tabular-nums">
									{figureText(past.expected, past.unit)}
								</td>
								{effect && (
									<td className="px-3 py-1.5 text-right">
										<ChangeText
											change={moves.get(Date.parse(past.scheduledAt)) ?? null}
										/>
									</td>
								)}
							</tr>
						))}
					</tbody>
				</table>
			</div>
		</div>
	)
}

const Part = ({ title, children }: { title: string; children: ReactNode }) => (
	<section className="flex flex-col gap-1.5">
		<h3 className="text-sm font-semibold">{title}</h3>
		{children}
	</section>
)

const Body = ({ detail }: { detail: ReleaseDetail }) => {
	const { release, others, effects, minutes, minCases } = detail
	const words = economyCopy.kinds[releaseKind(release.title)]
	return (
		<>
			<Figures release={release} />
			<div className="grid gap-4 sm:grid-cols-2">
				<Part title={copy.meaning}>
					<p className="text-sm text-pretty text-muted-foreground">{words.what}</p>
				</Part>
				<Part title={copy.usually}>
					<p className="text-sm text-pretty text-muted-foreground">{words.reaction}</p>
				</Part>
			</div>
			<Part title={copy.effect}>
				{effects.length === 0 ? (
					<p className="text-sm text-muted-foreground">{copy.noEffect}</p>
				) : (
					<>
						<p className="text-sm text-muted-foreground">
							{copy.effectHint(minutes)} {copy.honest}
						</p>
						<ul className="divide-y">
							{effects.map((effect) => (
								<EffectRow
									key={effect.instrumentId}
									effect={effect}
									minCases={minCases}
								/>
							))}
						</ul>
					</>
				)}
			</Part>
			{others.length > 0 && (
				<Part title={copy.together}>
					<ul className="flex flex-col gap-1 text-sm">
						{others.map((other) => (
							<li
								key={other.id}
								className="flex items-baseline justify-between gap-3"
							>
								<span className="min-w-0 truncate" title={other.title}>
									{releaseName(other.title)}
								</span>
								<span className="shrink-0 font-data text-muted-foreground tabular-nums">
									{figureText(other.actual, other.unit)} /{' '}
									{figureText(other.expected, other.unit)}
								</span>
							</li>
						))}
					</ul>
				</Part>
			)}
			<Part title={copy.history}>
				<PastReleases key={release.id} detail={detail} />
			</Part>
		</>
	)
}

export const ReleaseDialog = ({ id, onClose }: { id: string; onClose: () => void }) => {
	const query = useRelease(id)
	const release = query.data?.release
	return (
		<DetailDialog
			size="lg"
			title={release ? releaseName(release.title) : economyCopy.columns.release}
			description={
				release && (
					<span className="flex flex-wrap items-center gap-x-3 gap-y-1">
						<span>{placeOf(release.subject)}</span>
						<span>{moment.format(new Date(release.scheduledAt))}</span>
						{release.period && <span>{copy.for(release.period)}</span>}
						<ImportanceMark importance={release.importance} />
					</span>
				)
			}
			onClose={onClose}
		>
			{query.data && <Body detail={query.data} />}
			{query.isPending && <PageLoading />}
			{query.isError && !query.data && <Status level="critical">{copy.missing}</Status>}
		</DetailDialog>
	)
}
