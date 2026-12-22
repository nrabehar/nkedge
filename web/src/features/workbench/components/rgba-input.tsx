import { cn } from '$/cn'

import { cssToRgba, rgbaToCss, rgbaToHex } from '../engine/colors'
import { useWorkbenchCopy } from '../locales'

type RgbaInputProps = {
	id?: string
	value: number
	label?: string
	compact?: boolean
	onChange: (value: number) => void
}

const CHECKER = 'conic-gradient(#808080 25%, #c8c8c8 0 50%, #808080 0 75%, #c8c8c8 0) 0 0 / 8px 8px'

export const RgbaInput = ({ id, value, label, compact = false, onChange }: RgbaInputProps) => {
	const { drawings: copy } = useWorkbenchCopy()
	const alpha = value & 255
	const percent = Math.round((alpha / 255) * 100)
	return (
		<span className="inline-flex items-center gap-1.5">
			<span
				className="relative size-6 shrink-0 overflow-hidden rounded border border-input"
				style={{ background: CHECKER }}
			>
				<span className="absolute inset-0" style={{ background: rgbaToCss(value) }} />
				<input
					id={id}
					type="color"
					aria-label={label}
					title={label}
					value={rgbaToHex(value)}
					onChange={(event) =>
						onChange(((cssToRgba(event.target.value) & 0xffffff00) | alpha) >>> 0)
					}
					className="absolute inset-0 size-full cursor-pointer opacity-0"
				/>
			</span>
			<input
				type="range"
				min={0}
				max={255}
				value={alpha}
				aria-label={copy.selected.opacity}
				title={`${copy.selected.opacity}: ${String(percent)}%`}
				onChange={(event) =>
					onChange(((value & 0xffffff00) | event.target.valueAsNumber) >>> 0)
				}
				className={cn('h-1 cursor-pointer accent-(--ring)', compact ? 'w-12' : 'w-16')}
			/>
			{!compact && (
				<span className="w-9 text-right text-xs text-muted-foreground tabular-nums">
					{percent}%
				</span>
			)}
		</span>
	)
}
