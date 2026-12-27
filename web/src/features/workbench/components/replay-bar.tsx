import { NkClose, NkPause, NkPlay, NkSkipBack, NkSkipForward } from '@/shared/icons'

import { useState } from 'react'

import { Button } from '@ui/button'
import { Select } from '@ui/select'

import { REPLAY_SPEEDS } from '../engine/replay'
import type { ReplayState } from '../engine/replay'
import { workbenchCopy } from '../copy'

import { GotoDateDialog } from './goto-date-dialog'
import { ReplayTrade } from './replay-trade'
import type { ReplayTradeProps } from './replay-trade'

type ReplayBarProps = {
	state: ReplayState
	selecting: boolean
	onBack: () => void
	onForward: () => void
	onToggle: () => void
	onSpeed: (speed: ReplayState['speed']) => void
	onExit: () => void
	waiting: boolean
	onAnywhere: () => void
	onDate: (seconds: number) => void
	trade: ReplayTradeProps | undefined
}

const isSpeed = (value: number): value is ReplayState['speed'] =>
	REPLAY_SPEEDS.some((speed) => speed === value)

export const ReplayBar = ({
	state,
	selecting,
	onBack,
	onForward,
	onToggle,
	onSpeed,
	onExit,
	waiting,
	onAnywhere,
	onDate,
	trade,
}: ReplayBarProps) => {
	const copy = workbenchCopy.replay
	const [dating, setDating] = useState(false)
	return (
		<div
			role="toolbar"
			aria-label={copy.title}
			className="absolute bottom-16 left-1/2 z-30 flex max-w-[calc(100%-1rem)] -translate-x-1/2 flex-wrap items-center justify-center gap-1 rounded-lg border bg-popover px-2 py-1 text-popover-foreground shadow-md"
		>
			{selecting ? (
				<>
					<span className="px-2 text-sm">{waiting ? copy.loading : copy.select}</span>
					<Button size="sm" variant="outline" disabled={waiting} onClick={onAnywhere}>
						{copy.anywhere}
					</Button>
					<Button
						size="sm"
						variant="outline"
						disabled={waiting}
						onClick={() => setDating(true)}
					>
						{copy.date}
					</Button>
					<GotoDateDialog open={dating} onOpenChange={setDating} onGo={onDate} />
				</>
			) : (
				<>
					<Button variant="ghost" size="icon-sm" aria-label={copy.back} onClick={onBack}>
						<NkSkipBack />
					</Button>
					<Button
						variant="ghost"
						size="icon-sm"
						aria-label={state.playing ? copy.pause : copy.play}
						onClick={onToggle}
					>
						{state.playing ? <NkPause /> : <NkPlay />}
					</Button>
					<Button
						variant="ghost"
						size="icon-sm"
						aria-label={copy.forward}
						onClick={onForward}
					>
						<NkSkipForward />
					</Button>
					<Select
						aria-label={copy.speed}
						value={String(state.speed)}
						onValueChange={(value) => {
							const speed = Number(value)
							if (isSpeed(speed)) onSpeed(speed)
						}}
						className="h-7 w-auto"
					>
						{REPLAY_SPEEDS.map((speed) => (
							<option key={speed} value={speed}>
								{speed}x
							</option>
						))}
					</Select>
					{trade && <ReplayTrade {...trade} />}
				</>
			)}
			<Button variant="ghost" size="icon-sm" aria-label={copy.exit} onClick={onExit}>
				<NkClose />
			</Button>
		</div>
	)
}
