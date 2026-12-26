import { cn } from '$/cn'

import type { ZoomBox } from '../../chart/drawing-controller'
import { workbenchCopy } from '../../copy'
import type { Visibility } from '../../state/chart-settings'
import { visibilityClass } from '../visibility'

export const ZoomBoxOverlay = ({ box }: { box: ZoomBox | undefined }) =>
	box ? (
		<div
			aria-hidden
			className="pointer-events-none absolute z-20 border border-primary bg-primary/10"
			style={box}
		/>
	) : null

type UnitBadgeProps = { unit: React.ReactNode; width: number; visibility: Visibility }

export const UnitBadge = ({ unit, width, visibility }: UnitBadgeProps) =>
	unit ? (
		<div
			className={cn(
				'absolute top-0 right-0 z-20 flex h-8 items-center justify-center bg-background',
				visibilityClass(visibility),
			)}
			style={{ width: width || undefined }}
		>
			{unit}
		</div>
	) : null

export const PlacingHint = ({ toolName }: { toolName: string | undefined }) =>
	toolName ? (
		<div className="pointer-events-none absolute top-2 left-1/2 z-20 -translate-x-1/2 rounded-md border bg-popover px-3 py-1 text-xs text-popover-foreground shadow-md">
			{workbenchCopy.drawings.placing(toolName)}
		</div>
	) : null

export const RefreshingBar = ({ shown }: { shown: boolean }) =>
	shown ? (
		<div
			aria-hidden
			className="pointer-events-none absolute inset-x-0 top-0 z-20 h-0.5 overflow-hidden"
		>
			<div className="route-pending-bar h-full w-1/3 bg-ring" />
		</div>
	) : null
