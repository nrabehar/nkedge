import { useEffect, useMemo, useRef, useState } from 'react'
import type { KeyboardEvent, PointerEvent } from 'react'

import { cn } from '$/cn'

import type { Bar } from '../engine/bar'
import type { LogicalRange } from '../chart/view-range'
import { MIN_VISIBLE_BARS } from '../chart/view-range'
import {
	areaPath,
	brushOf,
	linePath,
	movedBrush,
	rangeOf,
	sampleCloses,
} from '../chart/navigator-geometry'
import type { Brush } from '../chart/navigator-geometry'
import { workbenchCopy } from '../copy'

const HEIGHT = 28
const INSET = 4
const HANDLE = 6
const SLOT_PX = 2
const KEY_STEPS = 10

type Mode = 'move' | 'left' | 'right' | 'jump'
type Drag = { mode: Mode; startX: number; brush: Brush }

const CURSORS: Record<Mode, string> = {
	move: 'cursor-grab',
	left: 'cursor-ew-resize',
	right: 'cursor-ew-resize',
	jump: 'cursor-pointer',
}

const modeAt = (x: number, brush: Brush): Mode => {
	if (Math.abs(x - brush.left) <= HANDLE) return 'left'
	if (Math.abs(x - brush.right) <= HANDLE) return 'right'
	return x > brush.left && x < brush.right ? 'move' : 'jump'
}

export function HistoryNavigator({
	bars,
	range,
	timeText,
	onRange,
}: {
	bars: readonly Bar[]
	range: LogicalRange | undefined
	timeText: (seconds: number) => string
	onRange: (range: LogicalRange) => void
}) {
	const copy = workbenchCopy.navigator
	const track = useRef<HTMLDivElement>(null)
	const drag = useRef<Drag | undefined>(undefined)
	const [width, setWidth] = useState(0)
	const [hover, setHover] = useState<Mode>('jump')
	const [dragging, setDragging] = useState(false)

	useEffect(() => {
		const observer = new ResizeObserver(([entry]) => {
			if (entry) setWidth(entry.contentRect.width)
		})
		if (track.current) observer.observe(track.current)
		return () => observer.disconnect()
	}, [])

	const count = bars.length
	const paths = useMemo(() => {
		const values = sampleCloses(
			bars.map((bar) => bar.close),
			Math.max(Math.floor(width / SLOT_PX), 2),
		)
		return {
			area: areaPath(values, width, HEIGHT - INSET),
			line: linePath(values, width, HEIGHT - INSET),
		}
	}, [bars, width])

	const ready = count > 1 && range !== undefined && width > 0
	const brush = ready ? brushOf(range, count, width) : { left: 0, right: 0 }
	const size = brush.right - brush.left
	const minWidth = (MIN_VISIBLE_BARS / Math.max(count - 1, 1)) * width
	const apply = (next: Brush) => {
		if (ready) onRange(rangeOf(next, count, width))
	}

	const pointerX = (event: PointerEvent) =>
		event.clientX - (track.current?.getBoundingClientRect().left ?? 0)

	const begin = (event: PointerEvent<HTMLDivElement>) => {
		if (!ready || event.button !== 0 || drag.current) return
		const x = pointerX(event)
		const mode = modeAt(x, brush)
		const start =
			mode === 'jump' ? movedBrush(brush, x - (brush.left + brush.right) / 2, width) : brush
		if (mode === 'jump') apply(start)
		drag.current = { mode: mode === 'jump' ? 'move' : mode, startX: x, brush: start }
		event.currentTarget.setPointerCapture(event.pointerId)
		setDragging(true)
	}

	const resized = (current: Drag, delta: number): Brush => {
		if (current.mode === 'left')
			return {
				left: Math.min(current.brush.left + delta, current.brush.right - minWidth),
				right: current.brush.right,
			}
		if (current.mode === 'right')
			return {
				left: current.brush.left,
				right: Math.max(current.brush.right + delta, current.brush.left + minWidth),
			}
		return movedBrush(current.brush, delta, width)
	}

	const follow = (event: PointerEvent<HTMLDivElement>) => {
		const current = drag.current
		if (current) apply(resized(current, pointerX(event) - current.startX))
		else if (ready) setHover(modeAt(pointerX(event), brush))
	}

	const end = () => {
		drag.current = undefined
		setDragging(false)
	}

	const keys: Record<string, (shift: boolean) => Brush> = {
		ArrowLeft: (shift) => movedBrush(brush, -(shift ? size : size / KEY_STEPS), width),
		ArrowDown: (shift) => movedBrush(brush, -(shift ? size : size / KEY_STEPS), width),
		ArrowRight: (shift) => movedBrush(brush, shift ? size : size / KEY_STEPS, width),
		ArrowUp: (shift) => movedBrush(brush, shift ? size : size / KEY_STEPS, width),
		PageUp: () => movedBrush(brush, -size, width),
		PageDown: () => movedBrush(brush, size, width),
		Home: () => ({ left: 0, right: size }),
		End: () => ({ left: width - size, right: width }),
	}

	const press = (event: KeyboardEvent) => {
		const step = keys[event.key]
		if (!step || !ready) return
		event.preventDefault()
		apply(step(event.shiftKey))
	}

	const span = range ? range.to - range.from : 0
	const from = range ? Math.min(Math.max(Math.round(range.from), 0), count - 1) : 0
	const first = bars[from]
	const last = range ? bars[Math.min(Math.max(Math.round(range.to), 0), count - 1)] : undefined
	const valueText =
		first && last ? copy.value(timeText(first.time), timeText(last.time)) : copy.label

	return (
		<div
			ref={track}
			onPointerDown={begin}
			onPointerMove={follow}
			onPointerUp={end}
			onPointerCancel={end}
			onPointerLeave={() => setHover('jump')}
			className={cn(
				'relative h-7 shrink-0 touch-none overflow-hidden border-t select-none',
				'after:pointer-events-none after:absolute after:inset-0 has-[input:focus-visible]:after:ring-2 has-[input:focus-visible]:after:ring-ring has-[input:focus-visible]:after:ring-inset',
				dragging ? 'cursor-grabbing' : CURSORS[hover],
			)}
		>
			<input
				type="range"
				className="sr-only"
				aria-label={copy.label}
				aria-valuetext={valueText}
				min={0}
				max={Math.max(count - 1, 0)}
				step={Math.max(Math.round(span / KEY_STEPS), 1)}
				value={from}
				disabled={!ready}
				onKeyDown={press}
				onChange={(event) => {
					const next = Number(event.target.value)
					if (ready) onRange({ from: next, to: next + span })
				}}
			/>
			{ready && (
				<>
					<svg
						aria-hidden
						width={width}
						height={HEIGHT}
						className="absolute inset-0 text-muted-foreground"
					>
						<g transform={`translate(0 ${String(INSET)})`}>
							<path d={paths.area} fill="currentColor" fillOpacity={0.12} />
							<path
								d={paths.line}
								fill="none"
								stroke="currentColor"
								strokeOpacity={0.8}
								strokeWidth={1}
								strokeLinejoin="round"
							/>
						</g>
					</svg>
					<div
						aria-hidden
						className="absolute inset-y-0 left-0 bg-background/70"
						style={{ width: Math.max(brush.left, 0) }}
					/>
					<div
						aria-hidden
						className="absolute inset-y-0 right-0 bg-background/70"
						style={{ width: Math.max(width - brush.right, 0) }}
					/>
					<div
						aria-hidden
						className="absolute inset-y-0 border-x border-ring/60 bg-ring/8"
						style={{ left: brush.left, width: Math.max(size, 1) }}
					>
						<span className="absolute top-1/2 -left-[2px] h-3 w-[3px] -translate-y-1/2 rounded-xs bg-ring" />
						<span className="absolute top-1/2 -right-[2px] h-3 w-[3px] -translate-y-1/2 rounded-xs bg-ring" />
					</div>
				</>
			)}
		</div>
	)
}
