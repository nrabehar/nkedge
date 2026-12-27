import { useEffect, useState } from 'react'
import type { RefObject } from 'react'

import type { MeasureBox } from '../../chart/measure-gesture'
import type { WorkbenchLayer } from '../../chart/workbench-layer'

export const useMeasure = (layer: RefObject<WorkbenchLayer | null>, market: string) => {
	const [box, setBox] = useState<MeasureBox>()

	useEffect(() => {
		layer.current?.onMeasure(setBox)
	}, [layer])

	useEffect(() => {
		layer.current?.clearMeasure()
	}, [layer, market])

	return box
}
