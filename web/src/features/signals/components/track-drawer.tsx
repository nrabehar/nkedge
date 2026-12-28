import { Link } from '@tanstack/react-router'

import { frameName } from '#/analysis'
import { formatDecimal } from '$/format-decimal'
import { Button } from '@ui/button'
import { PageLoading } from '@ui/page-layout'
import { Status } from '@ui/status'

import type { Track } from '../api/signals-api'
import { signalsCopy } from '../copy'
import { durationName } from '../engine/durations'
import { formatPercent, toneOf } from '../engine/signal-format'
import { describeTrackReason } from '../engine/reasons'
import { useSignalSettings, useTrack } from '../hooks/use-signals'
import { CheckList } from './check-list'
import { FoldBars } from './fold-bars'
import { ResultCurve } from './result-curve'
import { PanelFacts, PanelSection, SidePanel } from './side-panel'
import { TrackStatusBadge } from './track-status'

const copy = signalsCopy.track
const DAY_MS = 86_400_000

const TrialProgress = ({ closed, window }: { closed: number; window: number }) => {
	const done = closed % window
	return (
		<div className="flex flex-col gap-2 text-sm">
			<div
				role="progressbar"
				aria-label={copy.trial}
				aria-valuemin={0}
				aria-valuemax={window}
				aria-valuenow={done}
				className="h-1.5 overflow-hidden rounded-full bg-muted"
			>
				<div
					className="h-full rounded-full bg-foreground"
					style={{ width: `${(done / window) * 100}%` }}
				/>
			</div>
			<p className="text-pretty text-muted-foreground">{copy.trialText(done, window)}</p>
		</div>
	)
}

export const TrackDrawer = ({ track: listed, onClose }: { track: Track; onClose: () => void }) => {
	const loaded = useTrack(listed.id)
	const rules = useSignalSettings().data
	const track = loaded.data ?? listed
	const result = track.qualification
	const days = result ? Math.max(1, Math.round((result.to - result.from) / DAY_MS)) : 0
	const { record } = track
	return (
		<SidePanel
			title={`${track.symbol}, ${frameName(track.resolution)}`}
			description={track.model}
			closeLabel={copy.close}
			onClose={onClose}
		>
			<div className="flex flex-col gap-1.5">
				<TrackStatusBadge status={track.status} />
				<p className="text-sm text-pretty text-muted-foreground">
					{copy.meaning[track.status]}
				</p>
				{track.status === 'failed' && (
					<Status level="critical">{describeTrackReason(track)}</Status>
				)}
			</div>
			{track.status === 'trial' && rules && (
				<PanelSection title={copy.trial}>
					<TrialProgress closed={record.closed} window={rules.liveWindow} />
				</PanelSection>
			)}
			{result && (
				<PanelSection title={copy.test}>
					<p className="text-sm text-muted-foreground">
						{copy.tested(result.trades, durationName(days * 1440))}
					</p>
					{loaded.isPending && <PageLoading />}
					<ResultCurve points={result.curve} />
					<PanelFacts
						facts={[
							{
								label: copy.facts.net,
								value: (
									<span className={toneOf(result.netPercent)}>
										{formatPercent(result.netPercent)}
									</span>
								),
							},
							...(result.wins === undefined
								? []
								: [
										{
											label: copy.facts.won,
											value: copy.of(result.wins, result.trades),
										},
									]),
							...(result.typicalHoldMinutes === null
								? []
								: [
										{
											label: copy.facts.hold,
											value: durationName(result.typicalHoldMinutes),
										},
									]),
							...(track.costPercent === null
								? []
								: [
										{
											label: copy.facts.cost,
											value: `${formatDecimal(String(track.costPercent), { maximumFractionDigits: 3 })}%`,
										},
									]),
							{
								label: copy.facts.periods,
								value: <FoldBars folds={result.foldPercents} />,
							},
						]}
					/>
				</PanelSection>
			)}
			{result && rules && (
				<PanelSection title={copy.checksTitle}>
					<CheckList result={result} rules={rules} />
				</PanelSection>
			)}
			{record.closed > 0 && (
				<PanelSection title={track.status === 'trial' ? copy.practice : copy.live}>
					<PanelFacts
						facts={[
							{ label: copy.facts.won, value: copy.of(record.wins, record.closed) },
							{
								label: copy.facts.sum,
								value: (
									<span className={toneOf(record.netPercent)}>
										{formatPercent(record.netPercent)}
									</span>
								),
							},
						]}
					/>
				</PanelSection>
			)}
			<Button asChild variant="outline" className="mt-auto w-fit">
				<Link
					to="/chart"
					search={{ market: track.instrumentId, interval: track.resolution }}
				>
					{copy.open}
				</Link>
			</Button>
		</SidePanel>
	)
}
