import { Input } from '@ui/input'
import { Select } from '@ui/select'

import { FUNDAMENTAL_MODES, type FundamentalPolicy } from '../api/signals-api'
import { signalsCopy } from '../copy'

const modeOf = (value: string): FundamentalPolicy['mode'] =>
	FUNDAMENTAL_MODES.find((mode) => mode === value) ?? 'off'

type PolicyFieldsProps = {
	policy: FundamentalPolicy
	onChange: (policy: FundamentalPolicy) => void
}

export const PolicyFields = ({ policy, onChange }: PolicyFieldsProps) => {
	const copy = signalsCopy.form
	const change = (patch: Partial<FundamentalPolicy>) => onChange({ ...policy, ...patch })
	return (
		<fieldset className="flex flex-col gap-2 text-sm">
			<legend className="mb-1.5">{copy.fundamentals}</legend>
			<p className="text-xs leading-relaxed text-muted-foreground">{copy.fundamentalsHint}</p>
			<div className="grid gap-3 sm:grid-cols-2">
				<label className="flex flex-col gap-1.5">
					{copy.mode}
					<Select
						className="w-full"
						value={policy.mode}
						onValueChange={(value) => change({ mode: modeOf(value) })}
					>
						{FUNDAMENTAL_MODES.map((mode) => (
							<option key={mode} value={mode}>
								{copy.modes[mode]}
							</option>
						))}
					</Select>
				</label>
				{policy.mode !== 'off' && (
					<label className="flex flex-col gap-1.5">
						{copy.minBias}
						<Input
							type="number"
							inputMode="decimal"
							min={0}
							max={1}
							step={0.05}
							value={String(policy.minBias)}
							className="font-data"
							onChange={(event) => {
								const value = Number(event.target.value)
								if (Number.isFinite(value) && value >= 0 && value <= 1)
									change({ minBias: value })
							}}
						/>
					</label>
				)}
			</div>
			{(policy.mode === 'filter' || policy.mode === 'weight') && (
				<label className="flex items-center gap-2">
					<input
						type="checkbox"
						checked={policy.blackout}
						onChange={(event) => change({ blackout: event.target.checked })}
						className="size-4 cursor-pointer accent-(--ring)"
					/>
					{copy.blackout}
				</label>
			)}
		</fieldset>
	)
}
