import { useCallback, useRef, useState } from 'react'
import type { PointerEvent as ReactPointerEvent, RefObject } from 'react'

type Offset = { x: number; y: number }

const STORAGE_KEY = 'nkedge-bar-positions'

const isOffset = (value: unknown): value is Offset =>
	typeof value === 'object' &&
	value !== null &&
	'x' in value &&
	'y' in value &&
	typeof value.x === 'number' &&
	typeof value.y === 'number'

const load = (): Map<string, Offset> => {
	try {
		const parsed: unknown = JSON.parse(localStorage.getItem(STORAGE_KEY) ?? '{}')
		if (typeof parsed !== 'object' || parsed === null) return new Map()
		return new Map(
			Object.entries(parsed).filter((entry): entry is [string, Offset] => isOffset(entry[1])),
		)
	} catch {
		return new Map()
	}
}

const remembered = load()

const save = (): void => {
	try {
		localStorage.setItem(STORAGE_KEY, JSON.stringify(Object.fromEntries(remembered)))
	} catch {
		return
	}
}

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
			save()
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
