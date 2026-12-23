import { Input } from '@ui/input'

import type { Seed } from '../api/library-admin-api'
import { adminCopy as copy } from '../copy'
import { withOffset } from '../engine/library-forms'

interface SeedFieldsProps {
	anchors: readonly string[]
	value: Seed
	onChange: (value: Seed) => void
}

const Offset = ({
	label,
	value,
	step,
	onChange,
}: {
	label: string
	value: number
	step: number
	onChange: (value: number) => void
}) => (
	<label className="flex flex-col gap-1 text-xs text-muted-foreground">
		{label}
		<Input
			className="w-28"
			type="number"
			step={step}
			value={value}
			onChange={(event) => onChange(Number(event.target.value) || 0)}
		/>
	</label>
)

export const SeedFields = ({ anchors, value, onChange }: SeedFieldsProps) => {
	const placed = anchors.slice(1)
	if (placed.length === 0) return null
	return (
		<fieldset className="flex flex-col gap-2 rounded-md border p-2">
			<legend className="px-1 text-xs text-muted-foreground">
				{copy.library.fields.seed}
			</legend>
			<p className="text-xs text-muted-foreground">{copy.library.seedHelp}</p>
			<div className="flex flex-wrap items-end gap-2">
				<span className="w-20 font-mono text-xs">{anchors[0]}</span>
				<span className="text-xs text-muted-foreground">{copy.library.seedOrigin}</span>
			</div>
			{placed.map((name) => {
				const offset = value[name] ?? { bars: 0, price: 0 }
				return (
					<div key={name} className="flex flex-wrap items-end gap-2">
						<span className="w-20 pb-2 font-mono text-xs">{name}</span>
						<Offset
							label={copy.library.seedBars}
							value={offset.bars}
							step={1}
							onChange={(bars) =>
								onChange(withOffset(value, name, { ...offset, bars }))
							}
						/>
						<Offset
							label={copy.library.seedPrice}
							value={offset.price}
							step={0.01}
							onChange={(price) =>
								onChange(withOffset(value, name, { ...offset, price }))
							}
						/>
					</div>
				)
			})}
		</fieldset>
	)
}
