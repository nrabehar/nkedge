import { useState } from 'react'

import { apiErrorDetail } from '$api/api-error'
import { numberDraftOf, numbersOf, type NumberDraft, type NumberField } from '$/number-draft'
import { useCan } from '#/auth'
import { Button } from '@ui/button'
import { FormDialog } from '@ui/form-dialog'
import { NumberFields } from '@ui/number-fields'

import type { ScannerSettings, SettingKey } from '../api/schemas'
import { marketsCopy } from '../copy'
import { useSaveScannerSettings, useScannerSettings } from '../hooks/use-markets'

const copy = marketsCopy.settings

const GROUPS: Record<keyof typeof copy.groups, readonly NumberField<SettingKey>[]> = {
	list: [
		{ key: 'refreshSeconds', min: 30, max: 3600 },
		{ key: 'lateMinutes', min: 5, max: 1440 },
		{ key: 'releaseImportance', min: 1, max: 3 },
	],
	words: [
		{ key: 'usualDays', min: 20, max: 250 },
		{ key: 'calmPercent', min: 1, max: 49 },
		{ key: 'livelyPercent', min: 51, max: 99 },
		{ key: 'nearPercent', min: 1, max: 40 },
	],
	habits: [
		{ key: 'profileHours', min: 6, max: 168 },
		{ key: 'hoursDays', min: 60, max: 730 },
		{ key: 'correlationDays', min: 20, max: 365 },
		{ key: 'minStrengthCurrencies', min: 3, max: 20 },
	],
	news: [
		{ key: 'reactionDays', min: 180, max: 2555 },
		{ key: 'reactionMinutes', min: 15, max: 1440 },
		{ key: 'reactionMinCases', min: 5, max: 100 },
	],
}
const FIELDS = Object.values(GROUPS).flat()
const NAMES = Object.keys(GROUPS) as (keyof typeof GROUPS)[]

const SettingsForm = ({ saved, onClose }: { saved: ScannerSettings; onClose: () => void }) => {
	const [draft, setDraft] = useState<NumberDraft<SettingKey>>(() => numberDraftOf(FIELDS, saved))
	const save = useSaveScannerSettings()
	const values = numbersOf(FIELDS, draft)
	return (
		<FormDialog
			title={copy.title}
			description={copy.description}
			submitLabel={copy.save}
			pending={save.isPending}
			disabled={!values}
			error={save.isError ? (apiErrorDetail(save.error) ?? copy.failed) : undefined}
			onSubmit={() => values && save.mutate(values, { onSuccess: onClose })}
			onClose={onClose}
		>
			{NAMES.map((name) => (
				<fieldset
					key={name}
					className="flex flex-col gap-4 not-first:border-t not-first:pt-5"
				>
					<legend className="sr-only">{copy.groups[name]}</legend>
					<p aria-hidden="true" className="text-sm font-semibold">
						{copy.groups[name]}
					</p>
					<NumberFields
						fields={GROUPS[name]}
						draft={draft}
						words={copy.numbers}
						onChange={(key, text) =>
							setDraft((current) => ({ ...current, [key]: text }))
						}
					/>
				</fieldset>
			))}
		</FormDialog>
	)
}

export const MarketSettingsButton = () => {
	const canManage = useCan('manage_signals')
	const settings = useScannerSettings(canManage)
	const [open, setOpen] = useState(false)
	if (!settings.data) return null
	return (
		<>
			<Button size="sm" variant="outline" onClick={() => setOpen(true)}>
				{copy.open}
			</Button>
			{open && <SettingsForm saved={settings.data} onClose={() => setOpen(false)} />}
		</>
	)
}
