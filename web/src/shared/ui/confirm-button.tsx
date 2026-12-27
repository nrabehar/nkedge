import { IconLoader2, IconTrash } from '@tabler/icons-react'
import { AlertDialog } from 'radix-ui'
import { useId, useState, type ReactNode } from 'react'

import { Button } from '@ui/button'
import { Input } from '@ui/input'

import { commonCopy as copy } from '@/shared/copy'

type ConfirmButtonProps = {
	label: string
	title?: string
	question?: ReactNode
	action?: string
	phrase?: string | undefined
	compact?: boolean
	disabled?: boolean
	blocked?: ReactNode
	onConfirm: () => unknown
}

export const ConfirmButton = ({
	label,
	title,
	question,
	action,
	phrase,
	compact = false,
	disabled,
	blocked,
	onConfirm,
}: ConfirmButtonProps) => {
	const id = useId()
	const [open, setOpen] = useState(false)
	const [typed, setTyped] = useState('')
	const [pending, setPending] = useState(false)
	const isBlocked = Boolean(blocked)
	const locked = phrase !== undefined && typed.trim() !== phrase

	const change = (next: boolean) => {
		if (pending) return
		setOpen(next)
		setTyped('')
	}
	const confirm = async () => {
		if (isBlocked || locked || pending) return
		setPending(true)
		try {
			await onConfirm()
			setOpen(false)
			setTyped('')
		} catch {
			setTyped('')
		} finally {
			setPending(false)
		}
	}

	return (
		<AlertDialog.Root open={open} onOpenChange={change}>
			<AlertDialog.Trigger asChild>
				{compact ? (
					<Button
						variant="ghost"
						size="icon-sm"
						aria-label={label}
						title={label}
						disabled={disabled}
						className="text-muted-foreground hover:text-destructive"
					>
						<IconTrash />
					</Button>
				) : (
					<Button variant="destructive" size="sm" disabled={disabled}>
						<IconTrash />
						{label}
					</Button>
				)}
			</AlertDialog.Trigger>
			<AlertDialog.Portal>
				<AlertDialog.Overlay className="fixed inset-0 z-50 bg-black/50 duration-150 data-open:animate-in data-open:fade-in-0 data-closed:animate-out data-closed:fade-out-0" />
				<AlertDialog.Content className="fixed top-1/2 left-1/2 z-50 w-[min(27rem,calc(100vw-2rem))] -translate-x-1/2 -translate-y-1/2 overflow-hidden rounded-xl bg-popover text-popover-foreground shadow-xl ring-1 ring-foreground/10 duration-150 data-open:animate-in data-open:fade-in-0 data-open:zoom-in-95 data-closed:animate-out data-closed:fade-out-0 data-closed:zoom-out-95">
					<form
						onSubmit={(event) => {
							event.preventDefault()
							event.stopPropagation()
							void confirm()
						}}
					>
						<div className="flex flex-col gap-2 p-5">
							<AlertDialog.Title className="text-base font-semibold text-balance break-words">
								{isBlocked ? copy.notYet : (title ?? `${label}?`)}
							</AlertDialog.Title>
							<AlertDialog.Description asChild>
								<div className="flex flex-col gap-2 text-sm leading-relaxed text-muted-foreground">
									{blocked || (question ?? copy.irreversible)}
								</div>
							</AlertDialog.Description>
							{phrase !== undefined && !isBlocked && (
								<div className="flex flex-col gap-1.5 pt-2">
									<label htmlFor={id} className="text-sm">
										{copy.typeToConfirm}{' '}
										<span className="font-mono font-medium select-all">
											{phrase}
										</span>
									</label>
									<Input
										id={id}
										value={typed}
										autoComplete="off"
										spellCheck={false}
										className="font-mono"
										onChange={(event) => setTyped(event.target.value)}
									/>
								</div>
							)}
						</div>
						<footer className="flex justify-between gap-3 border-t bg-muted/40 px-5 py-3">
							<AlertDialog.Cancel asChild>
								<Button type="button" variant="outline" size="sm">
									{isBlocked ? copy.close : copy.cancel}
								</Button>
							</AlertDialog.Cancel>
							{!isBlocked && (
								<Button
									type="submit"
									size="sm"
									disabled={locked || pending}
									className="bg-destructive text-destructive-foreground hover:bg-destructive/85"
								>
									{pending && (
										<IconLoader2
											aria-hidden="true"
											className="animate-spin motion-reduce:animate-none"
										/>
									)}
									{action ?? label}
								</Button>
							)}
						</footer>
					</form>
				</AlertDialog.Content>
			</AlertDialog.Portal>
		</AlertDialog.Root>
	)
}
