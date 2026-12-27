import { useState } from 'react'

import { Button } from '@ui/button'
import { Input } from '@ui/input'
import { PageLoading, PageSection } from '@ui/page-layout'
import { Switch } from '@ui/switch'

import { FACTORS, fundamentalsApi, type BiasSettings } from '../api/fundamentals-api'
import { fundamentalsCopy } from '../copy'
import { draftOf, settingsBody, type SettingsDraft } from '../engine/settings-draft'
import { useBiasSettings, useFundamentalsMutation } from '../hooks/use-fundamentals'

const copy = fundamentalsCopy.settings

const NumberField = ({
	id,
	label,
	value,
	step,
	onChange,
}: {
	id: string
	label: string
	value: string
	step: number
	onChange: (value: string) => void
}) => (
	<div className="flex items-center justify-between gap-3 py-2">
		<label htmlFor={id} className="text-sm">
			{label}
		</label>
		<Input
			id={id}
			type="number"
			inputMode="decimal"
			min={0}
			step={step}
			value={value}
			className="h-7 w-20 text-right font-data"
			onChange={(event) => onChange(event.target.value)}
		/>
	</div>
)

const ToggleField = ({
	label,
	checked,
	onChange,
}: {
	label: string
	checked: boolean
	onChange: (checked: boolean) => void
}) => (
	<div className="flex items-center justify-between gap-3 py-2">
		<span className="text-sm">{label}</span>
		<Switch checked={checked} label={label} onChange={onChange} />
	</div>
)

const SettingsForm = ({ saved }: { saved: BiasSettings }) => {
	const initial = draftOf(saved)
	const [draft, setDraft] = useState<SettingsDraft>(initial)
	const change = (patch: Partial<SettingsDraft>) =>
		setDraft((current) => ({ ...current, ...patch }))
	const body = settingsBody(saved, draft)
	const dirty = JSON.stringify(draft) !== JSON.stringify(initial)
	const save = useFundamentalsMutation(fundamentalsApi.saveBiasSettings, copy.saved)

	return (
		<form
			className="flex flex-col gap-4"
			onSubmit={(event) => {
				event.preventDefault()
				if (body && dirty) save.mutate(body)
			}}
		>
			<div className="grid gap-px overflow-hidden rounded-lg border bg-border lg:grid-cols-2">
				<fieldset className="flex flex-col divide-y bg-background p-4">
					<legend className="contents">
						<span className="mb-2 text-sm font-medium">{copy.weights}</span>
					</legend>
					{FACTORS.map((factor) => (
						<NumberField
							key={factor}
							id={`weight-${factor}`}
							label={fundamentalsCopy.factors[factor]}
							value={draft.weights[factor] ?? ''}
							step={0.1}
							onChange={(value) =>
								change({ weights: { ...draft.weights, [factor]: value } })
							}
						/>
					))}
				</fieldset>
				<fieldset className="flex flex-col divide-y bg-background p-4">
					<legend className="contents">
						<span className="mb-2 text-sm font-medium">{copy.blackout}</span>
					</legend>
					<NumberField
						id="blackout-importance"
						label={copy.importance}
						value={draft.minImportance}
						step={1}
						onChange={(minImportance) => change({ minImportance })}
					/>
					<NumberField
						id="blackout-before"
						label={copy.before}
						value={draft.beforeMinutes}
						step={1}
						onChange={(beforeMinutes) => change({ beforeMinutes })}
					/>
					<NumberField
						id="blackout-after"
						label={copy.after}
						value={draft.afterMinutes}
						step={1}
						onChange={(afterMinutes) => change({ afterMinutes })}
					/>
					<ToggleField
						label={copy.enforce}
						checked={draft.enforce}
						onChange={(enforce) => change({ enforce })}
					/>
					<ToggleField
						label={copy.aiTone}
						checked={draft.useAi}
						onChange={(useAi) => change({ useAi })}
					/>
				</fieldset>
			</div>
			<div className="flex gap-2">
				<Button type="submit" size="sm" disabled={!dirty || !body || save.isPending}>
					{copy.save}
				</Button>
				<Button
					type="button"
					size="sm"
					variant="ghost"
					disabled={!dirty}
					onClick={() => setDraft(initial)}
				>
					{copy.reset}
				</Button>
			</div>
		</form>
	)
}

export const SettingsSection = () => {
	const settings = useBiasSettings()
	return (
		<PageSection title={copy.title}>
			{settings.isPending && <PageLoading />}
			{settings.data && (
				<SettingsForm key={JSON.stringify(settings.data)} saved={settings.data} />
			)}
		</PageSection>
	)
}
