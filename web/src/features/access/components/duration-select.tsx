import { IconX } from '@tabler/icons-react'
import { useState } from 'react'

import { Button } from '@ui/button'
import { Input } from '@ui/input'
import { Select } from '@ui/select'

import { accessCopy } from '../copy'
import { durationText, withCurrent, type DurationUnit } from '../engine/duration'

const copy = accessCopy.security
const CUSTOM = 'custom'

export const DurationSelect = ({
	label,
	value,
	unit,
	presets,
	max,
	onChange,
}: {
	label: string
	value: number
	unit: DurationUnit
	presets: readonly number[]
	max: number
	onChange: (value: number) => void
}) => {
	const [saved] = useState(value)
	const [custom, setCustom] = useState(false)
	const options = withCurrent(presets, saved)

	if (custom) {
		return (
			<div className="flex w-full items-center gap-2 sm:w-52">
				<Input
					type="number"
					min={1}
					max={max}
					required
					aria-label={copy.customValue(label, unit)}
					value={value || ''}
					onChange={(event) => onChange(Number(event.target.value))}
				/>
				<span className="text-sm text-muted-foreground">{unit}</span>
				<Button
					type="button"
					variant="ghost"
					size="icon-sm"
					aria-label={copy.backToList}
					title={copy.backToList}
					onClick={() => {
						setCustom(false)
						if (!options.includes(value)) onChange(saved)
					}}
				>
					<IconX />
				</Button>
			</div>
		)
	}

	return (
		<div className="w-full sm:w-52">
			<Select
				aria-label={label}
				value={String(value)}
				onValueChange={(next) => {
					if (next === CUSTOM) setCustom(true)
					else onChange(Number(next))
				}}
			>
				{withCurrent(options, value).map((option) => (
					<option key={option} value={String(option)}>
						{durationText(option, unit, copy.units)}
					</option>
				))}
				<option value={CUSTOM}>{copy.custom}</option>
			</Select>
		</div>
	)
}
