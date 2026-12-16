import { useState } from 'react'

import { Button } from '@ui/button'
import { Input } from '@ui/input'

import { useWorkbenchCopy } from '../locales'
import type { PaperSettings } from '../state/paper-schema'

type PaperSettingsFormProps = {
	settings: PaperSettings
	locked: boolean
	onSave: (settings: PaperSettings) => void
	onReset: () => void
}

export const PaperSettingsForm = ({
	settings,
	locked,
	onSave,
	onReset,
}: PaperSettingsFormProps) => {
	const { paper: copy } = useWorkbenchCopy()
	const [initial, setInitial] = useState(String(settings.initial))
	const [currency, setCurrency] = useState(settings.currency)
	const [commission, setCommission] = useState(String(settings.commission * 100))
	const [leverage, setLeverage] = useState(String(settings.leverage))
	const next: PaperSettings = {
		initial: Number.parseFloat(initial),
		currency: currency.trim().toUpperCase() || settings.currency,
		commission: Number.parseFloat(commission) / 100,
		leverage: Number.parseFloat(leverage),
	}
	const valid =
		next.initial > 0 &&
		next.commission >= 0 &&
		next.leverage >= 1 &&
		Number.isFinite(next.commission)

	return (
		<form
			className="flex flex-wrap items-end gap-3 p-3"
			onSubmit={(event) => {
				event.preventDefault()
				if (valid) onSave(next)
			}}
		>
			<label className="flex w-32 flex-col gap-1 text-xs text-muted-foreground">
				{copy.settings.initial}
				<Input
					inputMode="decimal"
					disabled={locked}
					value={initial}
					onChange={(event) => setInitial(event.target.value)}
				/>
			</label>
			<label className="flex w-24 flex-col gap-1 text-xs text-muted-foreground">
				{copy.settings.currency}
				<Input value={currency} onChange={(event) => setCurrency(event.target.value)} />
			</label>
			<label className="flex w-28 flex-col gap-1 text-xs text-muted-foreground">
				{copy.settings.commission}
				<Input
					inputMode="decimal"
					value={commission}
					onChange={(event) => setCommission(event.target.value)}
				/>
			</label>
			<label className="flex w-24 flex-col gap-1 text-xs text-muted-foreground">
				{copy.settings.leverage}
				<Input
					inputMode="decimal"
					value={leverage}
					onChange={(event) => setLeverage(event.target.value)}
				/>
			</label>
			<Button type="submit" disabled={!valid}>
				{copy.settings.save}
			</Button>
			<Button type="button" variant="outline" onClick={onReset}>
				{copy.settings.reset}
			</Button>
			{locked && <p className="text-xs text-muted-foreground">{copy.settings.locked}</p>}
		</form>
	)
}
