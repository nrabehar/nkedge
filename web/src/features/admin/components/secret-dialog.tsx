import { useState } from 'react'

import { Field } from '@ui/field'
import { FormDialog } from '@ui/form-dialog'
import { Input } from '@ui/input'

import { adminApi } from '../api/admin-api'
import { useAdminMutation } from '../hooks/use-admin'
import { adminCopy, fill } from '../copy'

const copy = adminCopy.secrets
const VALID_NAME = /^[A-Za-z0-9_.-]+$/

type SecretDialogProps = {
	replacing: string | undefined
	taken: ReadonlySet<string>
	onClose: () => void
}

export const SecretDialog = ({ replacing, taken, onClose }: SecretDialogProps) => {
	const [name, setName] = useState(replacing ?? '')
	const [value, setValue] = useState('')
	const trimmed = name.trim()
	const invalid = trimmed !== '' && !VALID_NAME.test(trimmed)
	const overwrites = replacing === undefined && taken.has(trimmed)
	const save = useAdminMutation(() => adminApi.saveSecret(trimmed, value), {
		success: () => adminCopy.common.saved,
	})

	return (
		<FormDialog
			size="sm"
			title={replacing ? fill(copy.replaceOne, { name: replacing }) : copy.add}
			description={copy.hint}
			submitLabel={replacing || overwrites ? copy.replace : copy.save}
			pending={save.isPending}
			disabled={trimmed === '' || value === '' || invalid}
			disabledReason={copy.needsBoth}
			onClose={onClose}
			onSubmit={() => save.mutate(undefined, { onSuccess: onClose })}
		>
			{replacing === undefined && (
				<Field
					label={copy.name}
					error={invalid ? copy.badName : undefined}
					hint={
						overwrites ? (
							<span className="text-warning">{copy.willReplace}</span>
						) : (
							copy.nameHint
						)
					}
				>
					{(control) => (
						<Input
							{...control}
							value={name}
							autoComplete="off"
							spellCheck={false}
							className="font-mono"
							onChange={(event) => setName(event.target.value)}
						/>
					)}
				</Field>
			)}
			<Field label={copy.value}>
				{(control) => (
					<Input
						{...control}
						type="password"
						autoComplete="new-password"
						value={value}
						className="font-mono"
						onChange={(event) => setValue(event.target.value)}
					/>
				)}
			</Field>
		</FormDialog>
	)
}
