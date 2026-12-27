import { useState } from 'react'

import { Field } from '@ui/field'
import { FormDialog } from '@ui/form-dialog'
import { Input } from '@ui/input'

import { accessCopy as copy } from '../copy'

export const NameForm = ({
	title,
	intro,
	initial = { name: '', description: '' },
	submitLabel,
	pending,
	onSubmit,
	onCancel,
}: {
	title: string
	intro?: string
	initial?: { name: string; description: string }
	submitLabel: string
	pending: boolean
	onSubmit: (value: { name: string; description: string }) => void
	onCancel: () => void
}) => {
	const [name, setName] = useState(initial.name)
	const [description, setDescription] = useState(initial.description)

	return (
		<FormDialog
			size="sm"
			title={title}
			description={intro}
			submitLabel={submitLabel}
			pending={pending}
			disabled={name.trim() === ''}
			disabledReason={copy.common.needsName}
			onClose={onCancel}
			onSubmit={() => onSubmit({ name: name.trim(), description: description.trim() })}
		>
			<Field label={copy.common.name}>
				{(control) => (
					<Input
						{...control}
						value={name}
						maxLength={80}
						onChange={(event) => setName(event.target.value)}
					/>
				)}
			</Field>
			<Field label={copy.common.description} hint={copy.common.descriptionHint}>
				{(control) => (
					<Input
						{...control}
						value={description}
						maxLength={300}
						onChange={(event) => setDescription(event.target.value)}
					/>
				)}
			</Field>
		</FormDialog>
	)
}
