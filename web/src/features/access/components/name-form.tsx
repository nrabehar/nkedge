import { useEffect, useRef, useState } from 'react'

import { Button } from '@ui/button'
import { Input } from '@ui/input'

import { accessCopy as copy } from '../copy'

export const NameForm = ({
	initial = { name: '', description: '' },
	submitLabel,
	pending,
	onSubmit,
	onCancel,
}: {
	initial?: { name: string; description: string }
	submitLabel: string
	pending: boolean
	onSubmit: (value: { name: string; description: string }) => void
	onCancel: () => void
}) => {
	const [name, setName] = useState(initial.name)
	const [description, setDescription] = useState(initial.description)
	const nameRef = useRef<HTMLInputElement>(null)

	useEffect(() => {
		nameRef.current?.focus()
	}, [])
	return (
		<form
			className="flex flex-col gap-3 rounded-lg border p-4"
			onSubmit={(event) => {
				event.preventDefault()
				onSubmit({ name: name.trim(), description: description.trim() })
			}}
		>
			<div className="grid gap-3 sm:grid-cols-[minmax(0,1fr)_minmax(0,2fr)]">
				<label className="flex flex-col gap-1.5 text-sm">
					{copy.common.name}
					<Input
						ref={nameRef}
						value={name}
						maxLength={80}
						onChange={(event) => setName(event.target.value)}
					/>
				</label>
				<label className="flex flex-col gap-1.5 text-sm">
					{copy.common.description}
					<Input
						value={description}
						maxLength={300}
						onChange={(event) => setDescription(event.target.value)}
					/>
				</label>
			</div>
			<div className="flex gap-2">
				<Button type="submit" size="sm" disabled={pending || name.trim() === ''}>
					{submitLabel}
				</Button>
				<Button type="button" size="sm" variant="ghost" onClick={onCancel}>
					{copy.common.cancel}
				</Button>
			</div>
		</form>
	)
}
