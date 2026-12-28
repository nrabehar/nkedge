import { IconChevronRight } from '@tabler/icons-react'
import { useState } from 'react'

import { frameName, MarketLean } from '#/analysis'

import type { Track } from '../api/signals-api'
import { signalsCopy } from '../copy'
import { formatPercent } from '../engine/signal-format'
import { ruleStory } from '../engine/strategy-story'
import { TrackDrawer } from './track-drawer'
import { TrialProgress } from './trial-progress'

const copy = signalsCopy.results.onTrial

const pastText = ({ qualification }: Track): string | undefined => {
	if (!qualification) return undefined
	const { trades, wins, netPercent } = qualification
	return copy.past(trades, formatPercent(netPercent), wins)
}

const TrialRow = ({ track, onOpen }: { track: Track; onOpen: () => void }) => (
	<li>
		<button
			type="button"
			onClick={onOpen}
			className="grid w-full grid-cols-[minmax(0,1fr)_auto] items-center gap-x-6 gap-y-3 px-3 py-4 text-left transition-colors outline-none hover:bg-muted/50 focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-inset lg:grid-cols-[10rem_minmax(0,1fr)_15rem_auto]"
		>
			<span className="flex min-w-0 flex-col gap-1">
				<span className="font-medium">
					{track.symbol}
					<span className="font-normal text-muted-foreground">
						, {frameName(track.resolution)}
					</span>
				</span>
				<MarketLean instrumentId={track.instrumentId} />
			</span>
			<span className="col-span-full flex min-w-0 flex-col gap-0.5 text-sm text-pretty lg:col-span-1">
				<span>{ruleStory(track.strategy)}</span>
				<span className="text-muted-foreground">{pastText(track)}</span>
			</span>
			<span className="col-span-full lg:col-span-1">
				{track.review && <TrialProgress review={track.review} />}
			</span>
			<IconChevronRight
				aria-hidden="true"
				className="size-4 text-muted-foreground max-lg:col-start-2 max-lg:row-start-1"
			/>
		</button>
	</li>
)

export const TrialList = ({ tracks }: { tracks: readonly Track[] }) => {
	const [opened, setOpened] = useState<string>()
	const picked = tracks.find((track) => track.id === opened)
	return (
		<>
			<ul className="divide-y border-y">
				{tracks.map((track) => (
					<TrialRow key={track.id} track={track} onOpen={() => setOpened(track.id)} />
				))}
			</ul>
			{picked && <TrackDrawer track={picked} onClose={() => setOpened(undefined)} />}
		</>
	)
}
