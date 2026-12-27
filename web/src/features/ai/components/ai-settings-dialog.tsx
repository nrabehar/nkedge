import { useState } from 'react'

import { numberDraftOf, numbersOf, type NumberField } from '$/number-draft'
import { Field } from '@ui/field'
import { DetailDialog, FormDialog } from '@ui/form-dialog'
import { NumberFields } from '@ui/number-fields'
import { PageLoading } from '@ui/page-layout'
import { Select } from '@ui/select'

import { aiApi, type AiProvider, type AiSettings, type PurposeSettings } from '../api/ai-api'
import { aiCopy, purposeName } from '../copy'
import { aiErrorMessage, useAiMutation, useAiSettings } from '../hooks/use-ai'

const copy = aiCopy.settings
const MAX_VOTERS = 10

const NUMBERS: readonly NumberField<Exclude<keyof AiSettings, 'purposes'>>[] = [
	{ key: 'requestTimeoutSeconds', min: 5, max: 300 },
	{ key: 'spareQuotaPercent', min: 0, max: 100 },
	{ key: 'raceMinSeconds', min: 0.5, max: 120, step: 0.5 },
	{ key: 'raceMaxSeconds', min: 0.5, max: 300, step: 0.5 },
	{ key: 'parallelCalls', min: 1, max: 50 },
	{ key: 'maxParallelCalls', min: 1, max: 50 },
	{ key: 'rateLimitPauseSeconds', min: 1, max: 86_400 },
	{ key: 'outagePauseSeconds', min: 0, max: 86_400 },
	{ key: 'refusedKeyPauseMinutes', min: 1, max: 10_080 },
]

const PurposeFields = ({
	purpose,
	value,
	providers,
	onChange,
}: {
	purpose: string
	value: PurposeSettings
	providers: readonly AiProvider[]
	onChange: (value: PurposeSettings) => void
}) => (
	<fieldset className="flex flex-col gap-4 rounded-lg border p-4">
		<legend className="px-1 text-sm font-semibold">{purposeName(purpose)}</legend>
		<Field label={copy.voters} hint={copy.votersHint}>
			{(control) => (
				<Select
					{...control}
					value={String(value.voters)}
					onValueChange={(next) => onChange({ ...value, voters: Number(next) })}
				>
					{Array.from({ length: MAX_VOTERS }, (_, index) => (
						<option key={index} value={String(index + 1)}>
							{copy.voterCount(index + 1)}
						</option>
					))}
				</Select>
			)}
		</Field>
		<fieldset className="flex flex-col gap-2">
			<legend className="pb-1 text-sm font-medium">{copy.who}</legend>
			{providers.map((provider) => (
				<label
					key={provider.id}
					className="flex cursor-pointer items-center gap-2.5 text-sm"
				>
					<input
						type="checkbox"
						className="size-4 accent-foreground"
						checked={value.providerIds.includes(provider.id)}
						onChange={(event) =>
							onChange({
								...value,
								providerIds: event.target.checked
									? [...value.providerIds, provider.id]
									: value.providerIds.filter((id) => id !== provider.id),
							})
						}
					/>
					{provider.name}
					<span className="truncate font-data text-xs text-muted-foreground">
						{provider.model}
					</span>
				</label>
			))}
			<p className="text-xs text-muted-foreground">
				{providers.length === 0 ? copy.noProviders : copy.whoHint}
			</p>
		</fieldset>
	</fieldset>
)

const SettingsForm = ({
	saved,
	providers,
	onClose,
}: {
	saved: AiSettings
	providers: readonly AiProvider[]
	onClose: () => void
}) => {
	const [purposes, setPurposes] = useState(saved.purposes)
	const [draft, setDraft] = useState(() => numberDraftOf(NUMBERS, saved))
	const save = useAiMutation(aiApi.saveSettings, { success: copy.saved, quiet: true })
	const numbers = numbersOf(NUMBERS, draft)
	const conflict =
		numbers !== undefined &&
		(numbers.raceMinSeconds > numbers.raceMaxSeconds ||
			numbers.parallelCalls > numbers.maxParallelCalls)

	return (
		<FormDialog
			title={copy.title}
			description={copy.description}
			submitLabel={copy.save}
			pending={save.isPending}
			disabled={!numbers || conflict}
			dirty={purposes !== saved.purposes}
			error={conflict ? copy.conflict : save.isError ? aiErrorMessage(save.error) : undefined}
			onClose={onClose}
			onSubmit={() => {
				if (numbers) save.mutate({ ...numbers, purposes }, { onSuccess: onClose })
			}}
		>
			{Object.entries(purposes).map(([purpose, value]) => (
				<PurposeFields
					key={purpose}
					purpose={purpose}
					value={value}
					providers={providers}
					onChange={(next) => setPurposes((current) => ({ ...current, [purpose]: next }))}
				/>
			))}
			<details
				className="group rounded-lg border px-4 py-3"
				open={!numbers || conflict || undefined}
			>
				<summary className="cursor-pointer text-sm font-medium select-none group-open:mb-4">
					{copy.advanced}
				</summary>
				<NumberFields
					fields={NUMBERS}
					draft={draft}
					words={copy.numbers}
					onChange={(key, value) => setDraft((current) => ({ ...current, [key]: value }))}
				/>
			</details>
		</FormDialog>
	)
}

export const AiSettingsDialog = ({
	providers,
	onClose,
}: {
	providers: readonly AiProvider[]
	onClose: () => void
}) => {
	const settings = useAiSettings()
	if (settings.data)
		return <SettingsForm saved={settings.data} providers={providers} onClose={onClose} />
	return (
		<DetailDialog title={copy.title} onClose={onClose}>
			{settings.isError ? (
				<p className="text-sm text-destructive">{aiErrorMessage(settings.error)}</p>
			) : (
				<PageLoading />
			)}
		</DetailDialog>
	)
}
