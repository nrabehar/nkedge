import { useEffect, useState } from 'react'
import type { RefObject } from 'react'

type ElementSize = { width: number; height: number }

export const useElementSize = (element: RefObject<HTMLElement | null>): ElementSize => {
	const [size, setSize] = useState<ElementSize>({ width: 0, height: 0 })

	useEffect(() => {
		const target = element.current
		if (!target) return undefined
		const observer = new ResizeObserver(() =>
			setSize({ width: target.clientWidth, height: target.clientHeight }),
		)
		observer.observe(target)
		return () => observer.disconnect()
	}, [element])

	return size
}
