import { IconTrash } from '@tabler/icons-react'
import { useEffect, useRef, useState } from 'react'

import { Button } from '@ui/button'

import { adminCopy as copy } from '../copy'

interface ConfirmButtonProps {
	label: string
	question?: string
	compact?: boolean
	disabled?: boolean
	onConfirm: () => void
}

export const ConfirmButton = ({
	label,
	question,
	compact = false,
	disabled,
	onConfirm,
}: ConfirmButtonProps) => {
	const [asking, setAsking] = useState(false)
	const confirm = useRef<HTMLButtonElement>(null)

	useEffect(() => {
		if (asking) confirm.current?.focus()
	}, [asking])

	if (!asking) {
		return compact ? (
			<Button
				variant="ghost"
				size="icon-sm"
				aria-label={label}
				title={label}
				disabled={disabled}
				className="text-muted-foreground hover:text-destructive"
				onClick={() => setAsking(true)}
			>
				<IconTrash />
			</Button>
		) : (
			<Button
				variant="destructive"
				size="sm"
				disabled={disabled}
				onClick={() => setAsking(true)}
			>
				<IconTrash />
				{label}
			</Button>
		)
	}

	return (
		<span className="inline-flex items-center gap-1">
			{question && <span className="text-xs text-muted-foreground">{question}</span>}
			<Button
				variant="destructive"
				size="sm"
				ref={confirm}
				onClick={() => {
					setAsking(false)
					onConfirm()
				}}
			>
				{copy.common.confirm}
			</Button>
			<Button variant="ghost" size="sm" onClick={() => setAsking(false)}>
				{copy.common.cancel}
			</Button>
		</span>
	)
}
