import {
	IconPlayerPause,
	IconPlayerPlay,
	IconPlayerSkipBack,
	IconPlayerSkipForward,
	IconX,
} from '@tabler/icons-react'

import { Button } from '@ui/button'
import { NativeSelect } from '@ui/input'

import { REPLAY_SPEEDS } from '../engine/replay'
import type { ReplayState } from '../engine/replay'
import { useWorkbenchCopy } from '../locales'

type ReplayBarProps = {
	state: ReplayState
	selecting: boolean
	onBack: () => void
	onForward: () => void
	onToggle: () => void
	onSpeed: (speed: ReplayState['speed']) => void
	onExit: () => void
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
}: ReplayBarProps) => {
	const { replay: copy } = useWorkbenchCopy()
	return (
		<div
			role="toolbar"
			aria-label={copy.title}
			className="absolute bottom-12 left-1/2 z-30 flex -translate-x-1/2 items-center gap-1 rounded-lg border bg-popover px-2 py-1 text-popover-foreground shadow-md"
		>
			{selecting ? (
				<span className="px-2 text-sm">{copy.select}</span>
			) : (
				<>
					<Button variant="ghost" size="icon-sm" aria-label={copy.back} onClick={onBack}>
						<IconPlayerSkipBack />
					</Button>
					<Button
						variant="ghost"
						size="icon-sm"
						aria-label={state.playing ? copy.pause : copy.play}
						onClick={onToggle}
					>
						{state.playing ? <IconPlayerPause /> : <IconPlayerPlay />}
					</Button>
					<Button
						variant="ghost"
						size="icon-sm"
						aria-label={copy.forward}
						onClick={onForward}
					>
						<IconPlayerSkipForward />
					</Button>
					<NativeSelect
						aria-label={copy.speed}
						value={state.speed}
						onChange={(event) => {
							const speed = Number(event.target.value)
							if (isSpeed(speed)) onSpeed(speed)
						}}
						className="h-7 w-auto"
					>
						{REPLAY_SPEEDS.map((speed) => (
							<option key={speed} value={speed}>
								{speed}x
							</option>
						))}
					</NativeSelect>
				</>
			)}
			<Button variant="ghost" size="icon-sm" aria-label={copy.exit} onClick={onExit}>
				<IconX />
			</Button>
		</div>
	)
}
