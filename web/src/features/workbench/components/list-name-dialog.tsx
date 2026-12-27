import { useState } from 'react'

import { Field } from '@ui/field'
import { FormDialog } from '@ui/form-dialog'
import { Input } from '@ui/input'

import { workbenchCopy } from '../copy'

const MOST = 40

type Props = {
	name: string | undefined
	taken: readonly string[]
	onSave: (name: string) => void
	onClose: () => void
}

export const ListNameDialog = ({ name, taken, onSave, onClose }: Props) => {
	const copy = workbenchCopy.watchlist
	const [value, setValue] = useState(name ?? '')
	const wanted = value.trim()
	const used =
		wanted !== name && taken.some((item) => item.toLowerCase() === wanted.toLowerCase())
	return (
		<FormDialog
			size="sm"
			title={name === undefined ? copy.newList : copy.rename}
			description={copy.newListHint}
			submitLabel={name === undefined ? copy.create : copy.save}
			disabled={wanted === '' || used}
			disabledReason={used ? copy.nameUsed : copy.nameNeeded}
			onSubmit={() => {
				onSave(wanted)
				onClose()
			}}
			onClose={onClose}
		>
			<Field label={copy.listName} error={used ? copy.nameUsed : undefined}>
				{(control) => (
					<Input
						{...control}
						value={value}
						maxLength={MOST}
						placeholder={copy.listExample}
						onChange={(event) => setValue(event.target.value)}
					/>
				)}
			</Field>
		</FormDialog>
	)
}
