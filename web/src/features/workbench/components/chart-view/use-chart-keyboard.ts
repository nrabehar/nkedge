import { useState } from 'react'
import type { RefObject } from 'react'

import type { WorkbenchLayer } from '../../chart/workbench-layer'

type Options = { keyboardJump: number; replaying: boolean; nudging: boolean }

const hasModifier = (event: React.KeyboardEvent): boolean =>
	event.altKey || event.ctrlKey || event.metaKey

export const useChartKeyboard = (
	layer: RefObject<WorkbenchLayer | null>,
	{ keyboardJump, replaying, nudging }: Options,
) => {
	const [keyboarding, setKeyboarding] = useState(false)

	const onKeyDown = (event: React.KeyboardEvent<HTMLDivElement>) => {
		if (event.target !== event.currentTarget || hasModifier(event)) return
		const jump = event.shiftKey ? keyboardJump : 1
		const actions: Record<string, (() => void) | undefined> = {
			ArrowLeft: replaying || nudging ? undefined : () => layer.current?.moveCursor(-jump),
			ArrowRight: replaying || nudging ? undefined : () => layer.current?.moveCursor(jump),
			Home: () => layer.current?.moveCursor('first'),
			End: () => layer.current?.moveCursor('last'),
			'+': () => layer.current?.zoom(1),
			'=': () => layer.current?.zoom(1),
			'-': () => layer.current?.zoom(-1),
			Escape: () => layer.current?.clearCursor(),
		}
		const action = actions[event.key]
		if (!action) return
		event.preventDefault()
		event.stopPropagation()
		setKeyboarding(event.key !== 'Escape')
		action()
	}

	const onPointerMove = () => setKeyboarding(false)

	const onBlur = () => {
		if (keyboarding) layer.current?.clearCursor()
		setKeyboarding(false)
	}

	return { keyboarding, onKeyDown, onPointerMove, onBlur }
}
