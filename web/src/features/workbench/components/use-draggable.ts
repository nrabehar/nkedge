import { useCallback, useRef, useState } from 'react'
import type { PointerEvent as ReactPointerEvent, RefObject } from 'react'

type Offset = { x: number; y: number }

const remembered = new Map<string, Offset>()

const clamp = (value: number, min: number, max: number): number =>
	Math.min(Math.max(value, min), Math.max(min, max))

export type Draggable = {
	ref: RefObject<HTMLDivElement | null>
	style: { marginLeft: number; marginTop: number }
	dragging: boolean
	grip: {
		onPointerDown: (event: ReactPointerEvent<HTMLElement>) => void
		onPointerMove: (event: ReactPointerEvent<HTMLElement>) => void
		onPointerUp: (event: ReactPointerEvent<HTMLElement>) => void
		onPointerCancel: (event: ReactPointerEvent<HTMLElement>) => void
		onDoubleClick: () => void
	}
}

type Session = {
	startX: number
	startY: number
	origin: Offset
	minX: number
	maxX: number
	minY: number
	maxY: number
}

export const useDraggable = (key: string): Draggable => {
	const ref = useRef<HTMLDivElement>(null)
	const session = useRef<Session | undefined>(undefined)
	const [offset, setOffset] = useState<Offset>(() => remembered.get(key) ?? { x: 0, y: 0 })
	const [dragging, setDragging] = useState(false)

	const commit = useCallback(
		(next: Offset) => {
			remembered.set(key, next)
			setOffset(next)
		},
		[key],
	)

	const onPointerDown = useCallback(
		(event: ReactPointerEvent<HTMLElement>) => {
			if (event.button !== 0) return
			const element = ref.current
			const parent = element?.offsetParent
			if (!element || !parent) return
			const box = element.getBoundingClientRect()
			const area = parent.getBoundingClientRect()
			session.current = {
				startX: event.clientX,
				startY: event.clientY,
				origin: offset,
				minX: area.left - box.left,
				maxX: area.right - box.right,
				minY: area.top - box.top,
				maxY: area.bottom - box.bottom,
			}
			event.currentTarget.setPointerCapture(event.pointerId)
			event.preventDefault()
			setDragging(true)
		},
		[offset],
	)

	const onPointerMove = useCallback(
		(event: ReactPointerEvent<HTMLElement>) => {
			const current = session.current
			if (!current) return
			commit({
				x:
					current.origin.x +
					clamp(event.clientX - current.startX, current.minX, current.maxX),
				y:
					current.origin.y +
					clamp(event.clientY - current.startY, current.minY, current.maxY),
			})
		},
		[commit],
	)

	const end = useCallback((event: ReactPointerEvent<HTMLElement>) => {
		session.current = undefined
		if (event.currentTarget.hasPointerCapture(event.pointerId)) {
			event.currentTarget.releasePointerCapture(event.pointerId)
		}
		setDragging(false)
	}, [])

	const reset = useCallback(() => commit({ x: 0, y: 0 }), [commit])

	return {
		ref,
		style: { marginLeft: offset.x, marginTop: offset.y },
		dragging,
		grip: {
			onPointerDown,
			onPointerMove,
			onPointerUp: end,
			onPointerCancel: end,
			onDoubleClick: reset,
		},
	}
}
