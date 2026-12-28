import { useState } from 'react'

import { numberDraftOf, numbersOf, type NumberField } from '$/number-draft'
import { FormDialog } from '@ui/form-dialog'
import { NumberFields } from '@ui/number-fields'
import { Switch } from '@ui/switch'

import { operationsApi, type OperationsSettings } from '../api/operations-api'
import { useAdminMutation, useErrorMessage } from '../hooks/use-admin'
import { operationsCopy } from '../operations-copy'

const copy = operationsCopy.settings

const NUMBERS: readonly NumberField<
	Exclude<keyof OperationsSettings, 'backupsEnabled' | 'backupMarketHistory'>
>[] = [
	{ key: 'backupEveryHours', min: 1, max: 720 },
	{ key: 'backupsKept', min: 1, max: 365 },
	{ key: 'diskWarningPercent', min: 50, max: 99 },
	{ key: 'silentAfterSeconds', min: 45, max: 3600 },
]

const Choice = ({
	label,
	hint,
	checked,
	onChange,
}: {
	label: string
	hint?: string
	checked: boolean
	onChange: (value: boolean) => void
}) => (
	<div className="flex items-start justify-between gap-4 text-sm">
		<span className="flex flex-col gap-0.5">
			<span className="font-medium">{label}</span>
			{hint && <span className="text-xs text-muted-foreground">{hint}</span>}
		</span>
		<Switch label={label} checked={checked} onChange={onChange} />
	</div>
)

export const ServerSettingsDialog = ({
	saved,
	onClose,
}: {
	saved: OperationsSettings
	onClose: () => void
}) => {
	const [draft, setDraft] = useState(() => numberDraftOf(NUMBERS, saved))
	const [enabled, setEnabled] = useState(saved.backupsEnabled)
	const [withPrices, setWithPrices] = useState(saved.backupMarketHistory)
	const message = useErrorMessage()
	const save = useAdminMutation(operationsApi.saveSettings, {
		success: () => operationsCopy.settingsSaved,
	})
	const numbers = numbersOf(NUMBERS, draft)

	return (
		<FormDialog
			title={copy.title}
			description={copy.description}
			submitLabel={copy.save}
			pending={save.isPending}
			disabled={!numbers}
			dirty={enabled !== saved.backupsEnabled || withPrices !== saved.backupMarketHistory}
			error={save.isError ? message(save.error) : undefined}
			onClose={onClose}
			onSubmit={() => {
				if (!numbers) return
				save.mutate(
					{ ...numbers, backupsEnabled: enabled, backupMarketHistory: withPrices },
					{ onSuccess: onClose },
				)
			}}
		>
			<Choice label={copy.backupsEnabled} checked={enabled} onChange={setEnabled} />
			<Choice
				label={copy.backupMarketHistory}
				hint={copy.backupMarketHistoryHint}
				checked={withPrices}
				onChange={setWithPrices}
			/>
			<NumberFields
				fields={NUMBERS}
				draft={draft}
				words={copy.numbers}
				onChange={(key, value) => setDraft((current) => ({ ...current, [key]: value }))}
			/>
		</FormDialog>
	)
}
