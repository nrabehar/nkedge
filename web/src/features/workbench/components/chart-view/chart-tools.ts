import type { NewsEvent } from '../../engine/chart-news'
import type { DrawingClip } from '../../state/drawing-clip'
import type { Anchors } from '../../state/workbench-state'
import type { Side } from '../../state/paper-schema'

export type ChartTools = {
	news: readonly NewsEvent[] | undefined
	replaying: boolean
	tradable: boolean
	last: number | undefined
	onOrder: (side: Side, kind: 'limit' | 'stop', price: number) => void
	onLine: (time: number, price: number) => void
	onJournal: ((price: number) => void) | undefined
	drawingJournal: (id: string) => (() => void) | undefined
	drawingPractice: (id: string) => (() => void) | undefined
	onReplay: (time: number) => void
	onSettings: () => void
	drawing: (id: string) => { name: string; locked: boolean } | undefined
	onDrawingSettings: (id: string) => void
	onDrawingAlert: ((id: string) => void) | undefined
	onDrawingLock: (id: string) => void
	onDrawingHide: (id: string) => void
	onDrawingCopy: (id: string) => void
	onDrawingDuplicate: (id: string) => void
	onDrawingPaste: (clip: DrawingClip, anchors: Anchors) => void
}
