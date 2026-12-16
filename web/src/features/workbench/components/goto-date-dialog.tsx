import { useState } from 'react'

import { Button } from '@ui/button'
import { Dialog, DialogContent, DialogDescription, DialogTitle } from '@ui/dialog'
import { Input } from '@ui/input'

import { useWorkbenchCopy } from '../locales'

type GotoDateDialogProps = {
	open: boolean
	onOpenChange: (open: boolean) => void
	onGo: (seconds: number) => void
}

export const GotoDateDialog = ({ open, onOpenChange, onGo }: GotoDateDialogProps) => {
	const { rangeBar: copy } = useWorkbenchCopy()
	const [value, setValue] = useState('')
	const seconds = value === '' ? Number.NaN : Date.parse(`${value}T00:00:00Z`) / 1000
	return (
		<Dialog open={open} onOpenChange={onOpenChange}>
			<DialogContent closeLabel={copy.close} className="sm:max-w-xs">
				<DialogTitle>{copy.gotoTitle}</DialogTitle>
				<DialogDescription className="sr-only">{copy.gotoDescription}</DialogDescription>
				<Input
					type="date"
					value={value}
					onChange={(event) => setValue(event.target.value)}
					aria-label={copy.gotoTitle}
				/>
				<Button
					disabled={Number.isNaN(seconds)}
					onClick={() => {
						onGo(seconds)
						onOpenChange(false)
					}}
				>
					{copy.gotoConfirm}
				</Button>
			</DialogContent>
		</Dialog>
	)
}
