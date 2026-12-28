import { IconBell } from '@tabler/icons-react'
import type { RefObject } from 'react'

import type { ServerAlert } from '#/notifications'

import type { Gutter } from '../../chart/layer-types'
import type { WorkbenchLayer } from '../../chart/workbench-layer'
import { workbenchCopy } from '../../copy'
import { rgbaToCss } from '../../engine/colors'
import { useChartSettings } from '../../state/chart-settings-store'

import { PriceLines } from './price-lines'
import type { PriceLine } from './price-lines'

export type AlertBook = {
	alerts: readonly ServerAlert[]
	onMove: (alert: ServerAlert, level: number) => void
	onRemove: (alert: ServerAlert) => void
}

type Props = {
	layer: RefObject<WorkbenchLayer | null>
	book: AlertBook
	digits: number
	gutter: Gutter
}

export const AlertLines = ({ layer, book, digits, gutter }: Props) => {
	const copy = workbenchCopy.alerts.line
	const color = rgbaToCss(useChartSettings().canvas.markerColor)
	const lines = book.alerts.flatMap((alert): PriceLine[] =>
		alert.condition.kind === 'price'
			? [
					{
						key: alert.id,
						price: alert.condition.level,
						color: alert.enabled ? color : undefined,
						name: (price) => copy.handle(alert.name, price),
						hint: copy.drag,
						removeLabel: copy.remove,
						onMove: (level) => book.onMove(alert, level),
						onRemove: () => book.onRemove(alert),
						label: (
							<>
								<IconBell
									aria-hidden
									className="size-3.5"
									style={{ color: alert.enabled ? color : undefined }}
								/>
								<span className="max-w-36 truncate">{alert.name}</span>
							</>
						),
					},
				]
			: [],
	)
	return <PriceLines layer={layer} lines={lines} digits={digits} gutter={gutter} />
}
