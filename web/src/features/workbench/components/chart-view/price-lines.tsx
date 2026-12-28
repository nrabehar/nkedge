import { IconX } from '@tabler/icons-react'
import { useEffect, useRef, useState } from 'react'
import type { ReactNode, RefObject } from 'react'

import { cn } from '$/cn'

import type { Gutter } from '../../chart/layer-types'
import type { WorkbenchLayer } from '../../chart/workbench-layer'
import { formatPrice } from '../../engine/format'

const KEY_PIXELS = 2

export type PriceLine = {
	key: string
	price: number
	tone?: string
	color?: string | undefined
	label: ReactNode
	name: (price: string) => string
	hint: string
	removeLabel?: string
	actions?: ReactNode
	onMove?: ((price: number) => void) | undefined
	onRemove?: () => void
}

type Props = {
	layer: RefObject<WorkbenchLayer | null>
	lines: readonly PriceLine[]
	digits: number
	gutter: Gutter
}

export const shiftedPrice = (
	layer: WorkbenchLayer | null,
	from: number,
	pixels: number,
	digits: number,
): number | undefined => {
	const y = layer?.yOf(from)
	const price = y === undefined ? undefined : layer?.priceAt(y + pixels)
	return price === undefined ? undefined : Number(price.toFixed(digits))
}

export const PriceLines = ({ layer, lines, digits, gutter }: Props) => {
	const frame = useRef<HTMLDivElement>(null)
	const [drag, setDrag] = useState<{ key: string; price: number }>()

	useEffect(() => {
		const view = layer.current
		if (!view) return undefined
		let waiting = 0
		const place = () => {
			waiting = 0
			for (const row of frame.current?.querySelectorAll<HTMLElement>('[data-price]') ?? []) {
				const y = view.yOf(Number(row.dataset.price))
				row.style.visibility = y === undefined ? 'hidden' : 'visible'
				if (y !== undefined) row.style.transform = `translateY(${String(Math.round(y))}px)`
			}
		}
		const request = () => {
			if (waiting === 0) waiting = requestAnimationFrame(place)
		}
		place()
		const stop = view.onPaint(request)
		return () => {
			stop()
			cancelAnimationFrame(waiting)
		}
	})

	const priceAt = (event: React.PointerEvent): number | undefined => {
		const top = frame.current?.getBoundingClientRect().top ?? 0
		const price = layer.current?.priceAt(event.clientY - top)
		return price === undefined ? undefined : Number(price.toFixed(digits))
	}

	return (
		<div
			ref={frame}
			className="pointer-events-none absolute top-0 left-0 z-20 overflow-hidden"
			style={{ right: gutter.right, bottom: gutter.bottom }}
		>
			{lines.map(({ key, tone, color, onMove, ...line }) => {
				const dragged = drag?.key === key ? drag.price : undefined
				const price = dragged ?? line.price
				const handlers = onMove
					? {
							onPointerDown: (event: React.PointerEvent) => {
								if (event.button !== 0) return
								event.preventDefault()
								event.currentTarget.setPointerCapture(event.pointerId)
								setDrag({ key, price })
							},
							onPointerMove: (event: React.PointerEvent) => {
								const next = priceAt(event)
								if (dragged !== undefined && next !== undefined)
									setDrag({ key, price: next })
							},
							onPointerUp: () => {
								if (dragged === undefined) return
								setDrag(undefined)
								if (dragged !== line.price) onMove(dragged)
							},
							onPointerCancel: () => setDrag(undefined),
						}
					: {}
				return (
					<div key={key} data-price={price} className="absolute inset-x-0 top-0 h-0">
						<div
							{...handlers}
							className={cn(
								'absolute inset-x-0 -top-1 h-2 touch-none',
								onMove && 'pointer-events-auto cursor-ns-resize',
							)}
						>
							<div
								className={cn('mt-1 border-t', tone, onMove && 'border-dashed')}
								style={{ borderColor: color }}
							/>
						</div>
						<div
							className={cn(
								'pointer-events-auto absolute right-2 flex h-6 -translate-y-1/2 items-stretch overflow-hidden rounded-[4px] border bg-popover text-xs whitespace-nowrap text-popover-foreground shadow-sm pointer-coarse:h-8',
								tone,
							)}
							style={{ borderColor: color }}
						>
							<button
								type="button"
								disabled={!onMove}
								{...handlers}
								aria-label={line.name(formatPrice(price, digits))}
								title={onMove && line.hint}
								onKeyDown={(event) => {
									const way = { ArrowUp: -1, ArrowDown: 1 }[event.key]
									if (!way || !onMove) return
									event.preventDefault()
									event.stopPropagation()
									const next = shiftedPrice(
										layer.current,
										price,
										way * KEY_PIXELS,
										digits,
									)
									if (next !== undefined) onMove(next)
								}}
								className={cn(
									'flex touch-none items-center gap-2 px-2 outline-none focus-visible:bg-accent',
									onMove && 'cursor-ns-resize',
								)}
							>
								{line.label}
								{dragged !== undefined && (
									<span className="font-data tabular-nums">
										{formatPrice(price, digits)}
									</span>
								)}
							</button>
							{line.actions}
							{line.onRemove && (
								<button
									type="button"
									aria-label={line.removeLabel}
									title={line.removeLabel}
									onClick={line.onRemove}
									className="flex cursor-pointer items-center border-l px-1.5 text-muted-foreground outline-none hover:bg-accent hover:text-accent-foreground focus-visible:bg-accent"
								>
									<IconX className="size-3.5" />
								</button>
							)}
						</div>
					</div>
				)
			})}
		</div>
	)
}
