import { useState } from 'react'

import { numberOf } from '$/number-draft'
import { FormDialog } from '@ui/form-dialog'
import { NumberFields } from '@ui/number-fields'

import { fundamentalsApi, type BiasSettings } from '../api/fundamentals-api'
import { fundamentalsCopy } from '../copy'
import { TUNING, TUNING_FIELDS, tuningBody, tuningDraftOf } from '../engine/tuning'
import { useFundamentalsMutation } from '../hooks/use-fundamentals'

const copy = fundamentalsCopy.settings.tuning

type TuningDialogProps = { settings: BiasSettings; onClose: () => void }

export const TuningDialog = ({ settings, onClose }: TuningDialogProps) => {
	const [draft, setDraft] = useState(() => tuningDraftOf(settings))
	const save = useFundamentalsMutation(fundamentalsApi.saveBiasSettings, copy.saved)
	const invalid = TUNING_FIELDS.filter(
		(field) => numberOf(field, draft[field.key] ?? '') === undefined,
	)
	const values = Object.fromEntries(
		Object.entries(draft).map(([key, text]) => [key, Number(text)]),
	)
	const impossible =
		(values['validation.minPositiveFolds'] ?? 0) > (values['validation.folds'] ?? 0)

	return (
		<FormDialog
			title={copy.title}
			description={copy.description}
			submitLabel={copy.save}
			pending={save.isPending}
			disabled={invalid.length > 0 || impossible}
			error={impossible ? copy.folds : undefined}
			onClose={onClose}
			onSubmit={() => save.mutate(tuningBody(settings, values), { onSuccess: onClose })}
		>
			{TUNING.map((group, index) => (
				<details
					key={group.key}
					open={index === 0}
					className="group shrink-0 rounded-lg border px-4 py-3"
				>
					<summary className="cursor-pointer text-sm font-medium select-none group-open:mb-4">
						{group.key === 'validation'
							? copy.validation
							: fundamentalsCopy.factors[group.key]}
					</summary>
					<NumberFields
						fields={group.fields}
						draft={draft}
						words={copy.numbers}
						onChange={(key, value) =>
							setDraft((current) => ({ ...current, [key]: value }))
						}
					/>
				</details>
			))}
		</FormDialog>
	)
}
