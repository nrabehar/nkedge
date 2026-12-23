import { memo } from 'react'

import { DrawingToolbar } from '../components/drawing-toolbar'
import type { ToolDock } from '../components/drawing-toolbar'
import { workbenchCopy } from '../copy'
import { toggleDrawingOption, toggleFavorite } from '../state/toggles'
import { workbenchStore } from '../state/workbench-store'
import { clearDrawings } from '../state/workbench-state'
import type { WorkbenchState } from '../state/workbench-state'

import type { DrawingSession } from './use-drawing-session'

const update = workbenchStore.update

type Props = {
	placement: ToolDock
	state: WorkbenchState
	session: DrawingSession
}

const LeftBarView = ({ placement, state, session }: Props) => {
	const drawingCopy = workbenchCopy.drawings
	const options = state.drawingOptions
	return (
		<DrawingToolbar
			placement={placement}
			activeTool={session.tool}
			userTools={session.userTools}
			cursor={state.cursor}
			magnet={options.magnet}
			magnetMode={options.magnetMode}
			snapIndicators={options.snapIndicators}
			hidden={options.hidden}
			stay={options.stay}
			locked={options.locked}
			lockedIndicators={options.lockIndicators}
			favoritesShown={options.favorites}
			favorites={state.favorites}
			hasDrawings={session.stored.length > 0}
			onTool={session.pickTool}
			onCursor={(cursor) => update((current) => ({ ...current, cursor }))}
			onMagnet={() => update((current) => toggleDrawingOption(current, 'magnet'))}
			onMagnetMode={(magnetMode) =>
				update((current) => ({
					...current,
					drawingOptions: { ...current.drawingOptions, magnetMode, magnet: true },
				}))
			}
			onSnapIndicators={() =>
				update((current) => toggleDrawingOption(current, 'snapIndicators'))
			}
			onHidden={() => update((current) => toggleDrawingOption(current, 'hidden'))}
			onStay={() => update((current) => toggleDrawingOption(current, 'stay'))}
			onLocked={() => update((current) => toggleDrawingOption(current, 'locked'))}
			onLockedIndicators={() =>
				update((current) => toggleDrawingOption(current, 'lockIndicators'))
			}
			onFavoritesBar={() => update((current) => toggleDrawingOption(current, 'favorites'))}
			onFavorite={(id) => update((current) => toggleFavorite(current, id))}
			onClear={() => {
				const instrumentId = state.instrumentId
				if (instrumentId !== undefined && window.confirm(drawingCopy.confirmClear)) {
					update((current) => clearDrawings(current, instrumentId))
					session.setSelection(undefined)
				}
			}}
		/>
	)
}

export const LeftBar = memo(
	LeftBarView,
	(previous, next) =>
		previous.placement === next.placement &&
		previous.state === next.state &&
		previous.session.tool === next.session.tool &&
		previous.session.userTools === next.session.userTools &&
		previous.session.stored === next.session.stored,
)
