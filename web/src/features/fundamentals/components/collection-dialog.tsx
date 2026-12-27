import { useState } from 'react'

import { numberDraftOf, numbersOf, type NumberField } from '$/number-draft'
import { DetailDialog, FormDialog } from '@ui/form-dialog'
import { NumberFields } from '@ui/number-fields'
import { PageLoading } from '@ui/page-layout'
import { Segmented } from '@ui/segmented'
import { Status } from '@ui/status'

import { fundamentalsApi, type MacroSettings } from '../api/fundamentals-api'
import { fundamentalsCopy } from '../copy'
import { useFundamentalsMutation, useMacroSettings } from '../hooks/use-fundamentals'

const copy = fundamentalsCopy.sources.collection
const IMPORTANCE = ['1', '2', '3'] as const

const NUMBERS = [
	{ key: 'burstBeforeSeconds', min: 0, max: 3600 },
	{ key: 'burstAfterSeconds', min: 10, max: 86_400 },
	{ key: 'burstEverySeconds', min: 1, max: 300 },
	{ key: 'lookbackDays', min: 1, max: 30 },
	{ key: 'lookaheadDays', min: 1, max: 60 },
	{ key: 'seriesOverlapDays', min: 1, max: 365 },
	{ key: 'maxBackoffMinutes', min: 1, max: 1440 },
	{ key: 'backfillChunksPerRun', min: 1, max: 50 },
	{ key: 'backfillPauseSeconds', min: 1, max: 3600 },
] as const satisfies readonly NumberField<keyof MacroSettings>[]

const CollectionForm = ({ saved, onClose }: { saved: MacroSettings; onClose: () => void }) => {
	const [draft, setDraft] = useState(() => numberDraftOf(NUMBERS, saved))
	const [importance, setImportance] = useState(saved.burstImportance)
	const save = useFundamentalsMutation(fundamentalsApi.saveMacroSettings, copy.saved)
	const numbers = numbersOf(NUMBERS, draft)
	const level = IMPORTANCE.find((item) => Number(item) === importance) ?? '3'

	return (
		<FormDialog
			title={copy.title}
			description={copy.description}
			submitLabel={fundamentalsCopy.sources.save}
			pending={save.isPending}
			disabled={!numbers}
			dirty={importance !== saved.burstImportance}
			onClose={onClose}
			onSubmit={() => {
				if (numbers)
					save.mutate({ ...numbers, burstImportance: importance }, { onSuccess: onClose })
			}}
		>
			<div className="flex flex-col gap-1.5">
				<span className="text-sm font-medium">{copy.burst}</span>
				<Segmented
					label={copy.burst}
					value={level}
					options={IMPORTANCE.map((value) => ({
						value,
						label: fundamentalsCopy.settings.importances[value],
					}))}
					onChange={(value) => setImportance(Number(value))}
				/>
			</div>
			<NumberFields
				fields={NUMBERS}
				draft={draft}
				words={copy.numbers}
				onChange={(key, value) => setDraft((current) => ({ ...current, [key]: value }))}
			/>
		</FormDialog>
	)
}

export const CollectionDialog = ({ onClose }: { onClose: () => void }) => {
	const settings = useMacroSettings()
	if (settings.data) return <CollectionForm saved={settings.data} onClose={onClose} />
	return (
		<DetailDialog title={copy.title} onClose={onClose}>
			{settings.isPending ? (
				<PageLoading />
			) : (
				<Status level="critical">{fundamentalsCopy.genericError}</Status>
			)}
		</DetailDialog>
	)
}
