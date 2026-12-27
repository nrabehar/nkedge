import { useState } from 'react'

import { workspaceApi, type WorkspaceSettings } from '@/shared/workspace'
import { numberDraftOf, numbersOf, type NumberField } from '$/number-draft'
import { FormDialog } from '@ui/form-dialog'
import { NumberFields } from '@ui/number-fields'

import { useAdminMutation, useErrorMessage, useWorkspaceSettings } from '../hooks/use-admin'
import { operationsCopy } from '../operations-copy'

const copy = operationsCopy.savedWork

const NUMBERS: readonly NumberField<keyof WorkspaceSettings>[] = [
	{ key: 'saveDelaySeconds', min: 0.5, max: 60, step: 0.5 },
	{ key: 'refreshSeconds', min: 5, max: 3600 },
	{ key: 'keptVersions', min: 0, max: 200 },
	{ key: 'versionEveryMinutes', min: 0, max: 1440 },
	{ key: 'maxDocumentKilobytes', min: 16, max: 4000 },
	{ key: 'maxAccountMegabytes', min: 1, max: 500 },
	{ key: 'maxDocuments', min: 1, max: 500 },
]

const SettingsForm = ({ saved, onClose }: { saved: WorkspaceSettings; onClose: () => void }) => {
	const [draft, setDraft] = useState(() => numberDraftOf(NUMBERS, saved))
	const message = useErrorMessage()
	const save = useAdminMutation(workspaceApi.updateSettings, {
		success: () => operationsCopy.settingsSaved,
	})
	const numbers = numbersOf(NUMBERS, draft)

	return (
		<FormDialog
			title={copy.title}
			description={copy.description}
			submitLabel={operationsCopy.settings.save}
			pending={save.isPending}
			disabled={!numbers}
			error={save.isError ? message(save.error) : undefined}
			onClose={onClose}
			onSubmit={() => {
				if (numbers) save.mutate(numbers, { onSuccess: onClose })
			}}
		>
			<NumberFields
				fields={NUMBERS}
				draft={draft}
				words={copy.numbers}
				onChange={(key, value) => setDraft((current) => ({ ...current, [key]: value }))}
			/>
		</FormDialog>
	)
}

export const WorkspaceSettingsDialog = ({ onClose }: { onClose: () => void }) => {
	const settings = useWorkspaceSettings()
	return settings.data ? <SettingsForm saved={settings.data} onClose={onClose} /> : null
}
