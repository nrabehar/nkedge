import { useState } from 'react'

import { numberDraftOf, numbersOf, type NumberField } from '$/number-draft'
import { ChoiceCards } from '@ui/choice-cards'
import { FormDialog } from '@ui/form-dialog'
import { NumberFields } from '@ui/number-fields'

import { FOLLOW_MODES, type JournalSettings } from '../api/journal-api'
import { journalCopy } from '../copy'
import { useSaveSettings } from '../hooks/use-journal'

const copy = journalCopy.settings

type NumberSetting = Exclude<keyof JournalSettings, 'followMode'>

const RISK: readonly NumberField<NumberSetting>[] = [
	{ key: 'riskPercent', min: 0.01, max: 100, step: 0.01 },
	{ key: 'maxRiskPercent', min: 0.01, max: 100, step: 0.01 },
	{ key: 'maxDailyLossPercent', min: 0.1, max: 100, step: 0.1 },
	{ key: 'maxOpenRiskPercent', min: 0.1, max: 100, step: 0.1 },
]
const BETS: readonly NumberField<NumberSetting>[] = [
	{ key: 'maxSameBet', min: 1, max: 50 },
	{ key: 'sameBetAt', min: 0.1, max: 1, step: 0.05 },
	{ key: 'sameBetDays', min: 20, max: 500 },
]
const READING: readonly NumberField<NumberSetting>[] = [
	{ key: 'newsHours', min: 1, max: 168 },
	{ key: 'newsImportance', min: 1, max: 3 },
	{ key: 'economyAt', min: 0.01, max: 1, step: 0.01 },
	{ key: 'minTrades', min: 5, max: 1000 },
]
const FIELDS = [...RISK, ...BETS, ...READING]
const GROUPS = [
	{ title: copy.groups.risk, fields: RISK },
	{ title: copy.groups.bets, fields: BETS },
	{ title: copy.groups.reading, fields: READING },
]

export const LimitsForm = ({
	settings,
	onClose,
}: {
	settings: JournalSettings
	onClose: () => void
}) => {
	const [draft, setDraft] = useState(() => numberDraftOf(FIELDS, settings))
	const [followMode, setFollowMode] = useState(settings.followMode)
	const save = useSaveSettings()
	const values = numbersOf(FIELDS, draft)
	const above = values !== undefined && values.riskPercent > values.maxRiskPercent
	return (
		<FormDialog
			title={copy.title}
			description={copy.description}
			submitLabel={copy.save}
			pendingLabel={copy.saving}
			pending={save.isPending}
			disabled={values === undefined || above}
			disabledReason={above ? copy.usualAbove : copy.invalid}
			onSubmit={() =>
				values && save.mutate({ ...values, followMode }, { onSuccess: onClose })
			}
			onClose={onClose}
		>
			{GROUPS.map(({ title, fields }, index) => (
				<section key={title} className="flex flex-col gap-4">
					<h3 className="font-semibold">{title}</h3>
					<NumberFields
						fields={fields}
						draft={draft}
						words={copy.fields}
						onChange={(key, value) =>
							setDraft((current) => ({ ...current, [key]: value }))
						}
					/>
					{index === 0 && (
						<ChoiceCards
							label={copy.follow}
							value={followMode}
							onChange={setFollowMode}
							options={FOLLOW_MODES.map((value) => ({
								value,
								...copy.followModes[value],
							}))}
						/>
					)}
				</section>
			))}
		</FormDialog>
	)
}
