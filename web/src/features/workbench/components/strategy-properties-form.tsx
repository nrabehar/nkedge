import { FILLS, SIZINGS } from '@nkedge/script'
import type { StrategySettings } from '@nkedge/script'

import { Input, NativeSelect } from '@ui/input'

import { useWorkbenchCopy } from '../locales'

type StrategyPropertiesFormProps = {
	values: StrategySettings
	onChange: (change: Partial<StrategySettings>) => void
}

type NumericKey = 'capital' | 'commission' | 'slippage' | 'size' | 'pyramiding' | 'leverage'

const NUMERIC: readonly { key: NumericKey; min: number; step: number | 'any' }[] = [
	{ key: 'capital', min: 1, step: 'any' },
	{ key: 'commission', min: 0, step: 0.01 },
	{ key: 'slippage', min: 0, step: 1 },
	{ key: 'size', min: 0, step: 'any' },
	{ key: 'pyramiding', min: 1, step: 1 },
	{ key: 'leverage', min: 0.01, step: 'any' },
]

export const StrategyPropertiesForm = ({ values, onChange }: StrategyPropertiesFormProps) => {
	const { tester: copy } = useWorkbenchCopy()
	const labels = copy.settings
	return (
		<div className="grid gap-3">
			{NUMERIC.map(({ key, min, step }) => (
				<div key={key} className="grid grid-cols-[1fr_9rem] items-center gap-3">
					<label htmlFor={`property-${key}`} className="truncate text-sm">
						{labels[key]}
					</label>
					<Input
						id={`property-${key}`}
						type="number"
						value={values[key]}
						min={min}
						step={step}
						onChange={(event) => {
							const next = event.target.valueAsNumber
							if (!Number.isNaN(next) && next >= min) {
								onChange({ [key]: key === 'pyramiding' ? Math.trunc(next) : next })
							}
						}}
					/>
				</div>
			))}
			<div className="grid grid-cols-[1fr_9rem] items-center gap-3">
				<label htmlFor="property-sizing" className="truncate text-sm">
					{labels.sizing}
				</label>
				<NativeSelect
					id="property-sizing"
					value={values.sizing}
					onChange={(event) => {
						const next = SIZINGS.find((item) => item === event.target.value)
						if (next) onChange({ sizing: next })
					}}
				>
					{SIZINGS.map((item) => (
						<option key={item} value={item}>
							{labels.sizings[item]}
						</option>
					))}
				</NativeSelect>
			</div>
			<div className="grid grid-cols-[1fr_9rem] items-center gap-3">
				<label htmlFor="property-fill" className="truncate text-sm">
					{labels.fill}
				</label>
				<NativeSelect
					id="property-fill"
					value={values.fill}
					onChange={(event) => {
						const next = FILLS.find((item) => item === event.target.value)
						if (next) onChange({ fill: next })
					}}
				>
					{FILLS.map((item) => (
						<option key={item} value={item}>
							{labels.fills[item]}
						</option>
					))}
				</NativeSelect>
			</div>
		</div>
	)
}
