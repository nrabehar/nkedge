import { useState } from 'react'

import { Button } from '@ui/button'

import { useAdminCopy } from '../locales'

interface ConfirmButtonProps {
	label: string
	disabled?: boolean
	onConfirm: () => void
}

export const ConfirmButton = ({ label, disabled, onConfirm }: ConfirmButtonProps) => {
	const copy = useAdminCopy()
	const [asking, setAsking] = useState(false)

	if (!asking) {
		return (
			<Button
				variant="destructive"
				size="sm"
				disabled={disabled}
				onClick={() => setAsking(true)}
			>
				{label}
			</Button>
		)
	}

	return (
		<span className="inline-flex items-center gap-1">
			<Button
				variant="destructive"
				size="sm"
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
