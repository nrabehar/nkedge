import { useEffect, useRef, useState } from 'react'

import { Button } from '@ui/button'
import { Input } from '@ui/input'

import { accountCopy as copy } from '../../copy'

export const InlineRename = ({
	value,
	label,
	onSave,
}: {
	value: string
	label: string
	onSave: (name: string) => void
}) => {
	const [editing, setEditing] = useState(false)
	const [draft, setDraft] = useState(value)
	const input = useRef<HTMLInputElement>(null)

	useEffect(() => {
		if (editing) input.current?.focus()
	}, [editing])

	if (!editing) {
		return (
			<Button
				variant="ghost"
				size="sm"
				aria-label={`${copy.rename} ${label}`}
				onClick={() => {
					setDraft(value)
					setEditing(true)
				}}
			>
				{copy.rename}
			</Button>
		)
	}

	return (
		<form
			className="flex items-center gap-1"
			onSubmit={(event) => {
				event.preventDefault()
				if (draft.trim() && draft.trim() !== value) onSave(draft.trim())
				setEditing(false)
			}}
		>
			<Input
				ref={input}
				aria-label={label}
				value={draft}
				maxLength={80}
				className="h-7 w-44"
				onChange={(event) => setDraft(event.target.value)}
			/>
			<Button type="submit" size="sm">
				{copy.save}
			</Button>
			<Button type="button" size="sm" variant="ghost" onClick={() => setEditing(false)}>
				{copy.cancel}
			</Button>
		</form>
	)
}
