import { Link } from '@tanstack/react-router'
import { useState } from 'react'

import { useCan } from '#/auth'
import { Button } from '@ui/button'
import { PageHeader, PageLoading, PageNotice, PageSection } from '@ui/page-layout'
import { Segmented } from '@ui/segmented'
import { Status } from '@ui/status'

import type { Signal, SignalKind } from '../api/signals-api'
import { signalsCopy } from '../copy'
import { isActive } from '../engine/signal-cache'
import { trustState, type TrustState } from '../engine/trust-state'
import { useSignalHistory, useSignalList, useSignalRecord, useTracks } from '../hooks/use-signals'
import { useSignalStream } from '../hooks/use-signal-stream'
import { RecordBreakdown } from './record-breakdown'
import { RecordSummary } from './record-summary'
import { SignalDrawer } from './signal-drawer'
import { SignalRows } from './signal-rows'

const copy = signalsCopy.results

type Opened = { signal: Signal; practice: boolean }

export const trustText = (state: TrustState): string => {
	if (state.kind === 'proven') return copy.trust.proven(state.proven, state.trial)
	if (state.kind === 'testing') return copy.trust.testing(state.done, state.total)
	if (state.kind === 'trial') return copy.trust.trial(state.trial, state.total)
	return state.kind === 'none' ? copy.trust.none(state.total) : copy.trust.empty
}

const History = ({ kind, onOpen }: { kind: SignalKind; onOpen: (opened: Opened) => void }) => {
	const history = useSignalHistory(kind)
	const signals = history.data?.pages.flat() ?? []
	return (
		<PageSection title={copy.history}>
			{history.isPending && <PageLoading />}
			{history.isError && <Status level="critical">{signalsCopy.panel.failed}</Status>}
			{signals.length > 0 && (
				<SignalRows
					signals={signals}
					practice={kind === 'practice'}
					onOpen={(signal) => onOpen({ signal, practice: kind === 'practice' })}
				/>
			)}
			{history.hasNextPage && (
				<Button
					size="sm"
					variant="outline"
					className="w-fit"
					disabled={history.isFetchingNextPage}
					onClick={() => void history.fetchNextPage()}
				>
					{copy.older}
				</Button>
			)}
		</PageSection>
	)
}

export const ResultsPage = () => {
	useSignalStream()
	const manages = useCan('manage_signals')
	const tracks = useTracks()
	const signals = useSignalList()
	const published = useSignalRecord('published')
	const practice = useSignalRecord('practice')
	const [picked, setPicked] = useState<SignalKind>()
	const [opened, setOpened] = useState<Opened>()

	const active = (signals.data ?? []).filter(isActive)
	const kind =
		picked ??
		(published.data?.closed === 0 && (practice.data?.closed ?? 0) > 0
			? 'practice'
			: 'published')
	const shown = kind === 'published' ? published : practice
	const loading = published.isPending || practice.isPending

	return (
		<div className="flex flex-col gap-7">
			<PageHeader
				title={copy.title}
				description={tracks.data ? trustText(trustState(tracks.data)) : copy.description}
				actions={
					manages && (
						<Button asChild variant="outline" size="sm">
							<Link to="/admin/signals" search={{ tab: 'tracks' }}>
								{copy.manage}
							</Link>
						</Button>
					)
				}
			/>
			{(signals.isError || tracks.isError || shown.isError) && (
				<Status level="critical">{signalsCopy.panel.failed}</Status>
			)}
			{signals.isSuccess && (
				<PageSection title={copy.now}>
					{active.length === 0 ? (
						<p className="text-sm text-muted-foreground">{copy.nothingNow}</p>
					) : (
						<SignalRows
							signals={active}
							practice={false}
							onOpen={(signal) => setOpened({ signal, practice: false })}
						/>
					)}
				</PageSection>
			)}
			<div className="flex flex-col gap-5">
				<div className="flex flex-col gap-2">
					<h2 className="text-lg font-semibold tracking-tight">{copy.past}</h2>
					<Segmented<SignalKind>
						label={copy.past}
						value={kind}
						className="w-fit"
						options={[
							{
								value: 'published',
								label: copy.kinds.published,
								badge: published.data?.closed ?? 0,
							},
							{
								value: 'practice',
								label: copy.kinds.practice,
								badge: practice.data?.closed ?? 0,
							},
						]}
						onChange={setPicked}
					/>
					<p className="max-w-3xl text-sm text-pretty text-muted-foreground">
						{copy.kindHints[kind]}
					</p>
				</div>
				{loading && <PageLoading />}
				{shown.data?.closed === 0 && (
					<PageNotice title={copy.emptyTitle[kind]}>{copy.emptyText[kind]}</PageNotice>
				)}
				{shown.data && shown.data.closed > 0 && (
					<>
						<RecordSummary record={shown.data} kind={kind} />
						<RecordBreakdown key={kind} record={shown.data} kind={kind} />
					</>
				)}
				{shown.data &&
					shown.data.closed + shown.data.held.closed + shown.data.late.closed > 0 && (
						<History key={kind} kind={kind} onOpen={setOpened} />
					)}
			</div>
			{opened && (
				<SignalDrawer
					key={opened.signal.id}
					signal={opened.signal}
					practice={opened.practice}
					onClose={() => setOpened(undefined)}
				/>
			)}
		</div>
	)
}
