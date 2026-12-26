import type { ControllerEvents, ToolSpec, TrackedDrawing } from '../../chart/drawing-controller'
import type { ChartObject } from '../../chart/drawing-primitive'
import type { CursorMode } from '../../chart/layer-types'
import type { MagnetMode } from '../../chart/magnet'

export type DrawingLayerProps = {
	objects: readonly ChartObject[]
	tracked: ReadonlyMap<string, TrackedDrawing>
	tool: ToolSpec | undefined
	toolName: string | undefined
	magnet: MagnetMode
	snapIndicators: boolean
	stay: boolean
	zoom: boolean
	cursor: CursorMode
	selected: string | undefined
	events: ControllerEvents
	overlay: React.ReactNode
}
