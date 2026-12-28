import { Link } from '@tanstack/react-router'

import { frameName } from '#/analysis'
import { Button } from '@ui/button'
import { PageLoading } from '@ui/page-layout'
import { Status } from '@ui/status'

import type { Signal, SignalDetail } from '../api/signals-api'
import { signalsCopy } from '../copy'
import { durationName } from '../engine/durations'
import { formatLevel, formatPercent, toneOf } from '../engine/signal-format'
import { distances, heldFor } from '../engine/signal-outcome'
import { strategyStory } from '../engine/strategy-story'
import { useSignalDetail } from '../hooks/use-signals'
import { EconomyFactors, ReleaseList } from './economy-at-signal'
import { PricePath } from './price-path'
import { PanelFacts, PanelSection, SidePanel } from './side-panel'

const copy = signalsCopy.detail
const moment = new Intl.DateTimeFormat(undefined, {
	weekday: 'long',
	day: 'numeric',
	month: 'long',
	hour: '2-digit',
	minute: '2-digit',
})

const Outcome = ({ signal }: { signal: Signal }) => {
	const held = heldFor(signal)
	const reason = signal.exitReason
		? (signalsCopy.exits[signal.exitReason] ?? signal.exitReason)
		: undefined
	if (signal.resultPercent === null || !held)
		return <p className="font-medium">{copy.states[signal.state] ?? signal.state}</p>
	return (
		<p className="flex flex-wrap items-baseline gap-x-3">
			<span
				className={`font-data text-3xl font-medium tracking-tight ${toneOf(signal.resultPercent)}`}
			>
				{formatPercent(signal.resultPercent)}
			</span>
			<span className="text-sm text-muted-foreground">{copy.ended(reason, held)}</span>
		</p>
	)
}

const Trust = ({ detail }: { detail: SignalDetail }) => {
	const { test } = detail
	if (!test) return <p className="text-sm text-muted-foreground">{copy.noTest}</p>
	return (
		<PanelFacts
			facts={[
				{ label: copy.facts.trades, value: String(test.trades) },
				...(test.wins === null
					? []
					: [
							{
								label: copy.facts.won,
								value: signalsCopy.track.of(test.wins, test.trades),
							},
						]),
				...(test.typicalHoldMinutes === null
					? []
					: [
							{
								label: copy.facts.hold,
								value: durationName(test.typicalHoldMinutes),
							},
						]),
				...(test.longHoldMinutes === null
					? []
					: [
							{
								label: copy.facts.long,
								value: copy.upTo(durationName(test.longHoldMinutes)),
							},
						]),
			]}
		/>
	)
}

const Body = ({ detail }: { detail: SignalDetail }) => {
	const { signal, path } = detail
	const { risk, reward } = distances(signal)
	const entry = signal.entryPrice ?? signal.orderPrice
	const none = signal.state === 'closed' ? copy.notStored : undefined
	return (
		<>
			<PanelSection title={copy.why}>
				<p className="text-sm text-pretty">
					{strategyStory(detail.strategy.slug, signal.side)}
				</p>
				<p className="text-sm text-muted-foreground">
					{copy.rule(detail.strategy.name, frameName(signal.resolution))}
				</p>
			</PanelSection>
			<PanelSection title={copy.economy}>
				<EconomyFactors verdict={signal.fundamentals} />
			</PanelSection>
			<PanelSection title={copy.risk}>
				<PanelFacts
					facts={[
						{ label: copy.entry, value: formatLevel(entry) },
						{
							label: copy.stop,
							value:
								signal.stop === null
									? (none ?? copy.noStop)
									: copy.level(
											formatLevel(signal.stop, entry),
											formatPercent(risk === undefined ? null : -risk),
										),
						},
						{
							label: copy.target,
							value:
								signal.target === null
									? (none ?? copy.noTarget)
									: copy.level(
											formatLevel(signal.target, entry),
											formatPercent(reward ?? null),
										),
						},
					]}
				/>
			</PanelSection>
			{path && (
				<PanelSection title={copy.happened}>
					<PricePath signal={signal} path={path} />
					<PanelFacts
						facts={[
							{ label: copy.best, value: formatPercent(path.bestPercent) },
							{ label: copy.worst, value: formatPercent(path.worstPercent) },
						]}
					/>
				</PanelSection>
			)}
			<PanelSection title={copy.releases}>
				<ReleaseList releases={detail.releases} />
			</PanelSection>
			<PanelSection title={copy.trust}>
				<Trust detail={detail} />
			</PanelSection>
		</>
	)
}

type SignalDrawerProps = {
	signal: Signal
	practice: boolean
	onNote?: ((signal: Signal) => void) | undefined
	onClose: () => void
}

export const SignalDrawer = ({ signal: listed, practice, onNote, onClose }: SignalDrawerProps) => {
	const detail = useSignalDetail(listed.id)
	const signal = detail.data?.signal ?? listed
	return (
		<SidePanel
			title={copy.title(
				practice ? signalsCopy.bets[signal.side] : signalsCopy.advice[signal.side],
				signal.symbol,
			)}
			description={moment.format(new Date(signal.signaledAt))}
			closeLabel={copy.close}
			onClose={onClose}
		>
			<div className="flex flex-col gap-2">
				<Outcome signal={signal} />
				{practice && <Status level="warning">{copy.practice}</Status>}
				{signal.late && <Status level="warning">{signalsCopy.lateHint}</Status>}
				{signal.revisedAt && <Status level="warning">{signalsCopy.revisedHint}</Status>}
			</div>
			{detail.isPending && <PageLoading />}
			{detail.isError && <Status level="critical">{copy.failed}</Status>}
			{detail.data && <Body detail={detail.data} />}
			<div className="mt-auto flex flex-col gap-3">
				<div className="flex flex-wrap gap-2">
					{onNote && !practice && (
						<Button onClick={() => onNote(signal)}>{copy.note}</Button>
					)}
					<Button asChild variant="outline">
						<Link
							to="/chart"
							search={{ market: signal.instrumentId, interval: signal.resolution }}
						>
							{copy.chart}
						</Link>
					</Button>
					<Button asChild variant="outline">
						<Link to="/markets/$marketId" params={{ marketId: signal.instrumentId }}>
							{copy.market}
						</Link>
					</Button>
				</div>
				{onNote && !practice && (
					<p className="text-sm text-muted-foreground">{copy.noteHint}</p>
				)}
			</div>
		</SidePanel>
	)
}
