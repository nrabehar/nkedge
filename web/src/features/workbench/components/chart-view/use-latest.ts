import { useEffect, useRef } from 'react'
import type { RefObject } from 'react'

export const useLatest = <Value>(value: Value): RefObject<Value> => {
	const latest = useRef(value)
	useEffect(() => {
		latest.current = value
	}, [value])
	return latest
}
