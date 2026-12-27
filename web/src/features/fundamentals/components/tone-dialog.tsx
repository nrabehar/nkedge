import { useState } from 'react'

import { Field } from '@ui/field'
import { FormDialog } from '@ui/form-dialog'
import { Textarea } from '@ui/textarea'

import { fundamentalsApi, type BiasSettings } from '../api/fundamentals-api'
import { fundamentalsCopy } from '../copy'
import { phrasesOf, phrasesValid } from '../engine/phrases'
import { useFundamentalsMutation } from '../hooks/use-fundamentals'

const copy = fundamentalsCopy.settings.toneDialog
const LISTS = ['hawkish', 'dovish'] as const

type ToneDialogProps = { tone: BiasSettings['tone']; onClose: () => void }

export const ToneDialog = ({ tone, onClose }: ToneDialogProps) => {
	const [instructions, setInstructions] = useState(tone.instructions)
	const [lists, setLists] = useState({
		hawkish: tone.hawkish.join('\n'),
		dovish: tone.dovish.join('\n'),
	})
	const save = useFundamentalsMutation(fundamentalsApi.saveBiasSettings, copy.saved)
	const trimmed = instructions.trim()
	const badInstructions = trimmed.length < 20 || trimmed.length > 4000
	const hawkish = phrasesOf(lists.hawkish)
	const dovish = phrasesOf(lists.dovish)
	const invalid = badInstructions || !phrasesValid(hawkish) || !phrasesValid(dovish)

	return (
		<FormDialog
			title={copy.title}
			description={copy.description}
			submitLabel={copy.save}
			size="lg"
			pending={save.isPending}
			disabled={invalid}
			onClose={onClose}
			onSubmit={() =>
				save.mutate(
					{ tone: { ...tone, instructions: trimmed, hawkish, dovish } },
					{ onSuccess: onClose },
				)
			}
		>
			<Field
				label={copy.instructions}
				hint={copy.instructionsHint}
				error={badInstructions ? copy.instructionsError : undefined}
			>
				{(control) => (
					<Textarea
						{...control}
						value={instructions}
						onChange={(event) => setInstructions(event.target.value)}
					/>
				)}
			</Field>
			<div className="grid gap-5 sm:grid-cols-2">
				{LISTS.map((list) => (
					<Field
						key={list}
						label={copy[list]}
						hint={copy.phrasesHint}
						error={phrasesValid(phrasesOf(lists[list])) ? undefined : copy.phrasesError}
					>
						{(control) => (
							<Textarea
								{...control}
								className="h-56"
								spellCheck={false}
								value={lists[list]}
								onChange={(event) =>
									setLists((current) => ({
										...current,
										[list]: event.target.value,
									}))
								}
							/>
						)}
					</Field>
				))}
			</div>
		</FormDialog>
	)
}
