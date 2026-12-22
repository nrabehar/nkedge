import { ALLOWS, FILLS, SIZINGS } from '@nkedge/script'
import type { StrategySettings } from '@nkedge/script'

import { Input } from '@ui/input'
import { Select } from '@ui/select'

import { workbenchCopy } from '../copy'

type StrategyPropertiesFormProps = {
	values: StrategySettings
	onChange: (change: Partial<StrategySettings>) => void
}

type NumericKey =
	| 'capital'
	| 'commission'
	| 'slippage'
	| 'size'
	| 'pyramiding'
	| 'leverage'
	| 'maxDrawdown'
	| 'maxDailyLoss'
	| 'maxLossStreak'
	| 'maxDailyOrders'
	| 'maintenance'

const WHOLE: ReadonlySet<NumericKey> = new Set(['pyramiding', 'maxLossStreak', 'maxDailyOrders'])

const NUMERIC: readonly { key: NumericKey; min: number; step: number | 'any' }[] = [
	{ key: 'capital', min: 1, step: 'any' },
	{ key: 'commission', min: 0, step: 0.01 },
	{ key: 'slippage', min: 0, step: 1 },
	{ key: 'size', min: 0, step: 'any' },
	{ key: 'pyramiding', min: 1, step: 1 },
	{ key: 'leverage', min: 0.01, step: 'any' },
	{ key: 'maxDrawdown', min: 0, step: 'any' },
	{ key: 'maxDailyLoss', min: 0, step: 'any' },
	{ key: 'maxLossStreak', min: 0, step: 1 },
	{ key: 'maxDailyOrders', min: 0, step: 1 },
	{ key: 'maintenance', min: 0, step: 'any' },
]

export const StrategyPropertiesForm = ({ values, onChange }: StrategyPropertiesFormProps) => {
	const copy = workbenchCopy.tester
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
								onChange({ [key]: WHOLE.has(key) ? Math.trunc(next) : next })
							}
						}}
					/>
				</div>
			))}
			<div className="grid grid-cols-[1fr_9rem] items-center gap-3">
				<label htmlFor="property-sizing" className="truncate text-sm">
					{labels.sizing}
				</label>
				<Select
					id="property-sizing"
					value={values.sizing}
					onValueChange={(value) => {
						const next = SIZINGS.find((item) => item === value)
						if (next) onChange({ sizing: next })
					}}
				>
					{SIZINGS.map((item) => (
						<option key={item} value={item}>
							{labels.sizings[item]}
						</option>
					))}
				</Select>
			</div>
			<div className="grid grid-cols-[1fr_9rem] items-center gap-3">
				<label htmlFor="property-fill" className="truncate text-sm">
					{labels.fill}
				</label>
				<Select
					id="property-fill"
					value={values.fill}
					onValueChange={(value) => {
						const next = FILLS.find((item) => item === value)
						if (next) onChange({ fill: next })
					}}
				>
					{FILLS.map((item) => (
						<option key={item} value={item}>
							{labels.fills[item]}
						</option>
					))}
				</Select>
			</div>
			<div className="grid grid-cols-[1fr_9rem] items-center gap-3">
				<label htmlFor="property-allow" className="truncate text-sm">
					{labels.allow}
				</label>
				<Select
					id="property-allow"
					value={values.allow}
					onValueChange={(value) => {
						const next = ALLOWS.find((item) => item === value)
						if (next) onChange({ allow: next })
					}}
				>
					{ALLOWS.map((item) => (
						<option key={item} value={item}>
							{labels.allows[item]}
						</option>
					))}
				</Select>
			</div>
		</div>
	)
}
