import { IconAlertTriangle, IconLoader2 } from '@tabler/icons-react'
import { Fragment, useRef, useState, type ReactNode } from 'react'

import { cn } from '$/cn'
import { Button } from '@ui/button'
import { Dialog, DialogContent, DialogDescription, DialogTitle } from '@ui/dialog'

import { commonCopy as copy } from '@/shared/copy'

type FormDialogProps = {
	title: ReactNode
	description?: ReactNode
	submitLabel: string
	pendingLabel?: string
	pending?: boolean
	disabled?: boolean
	disabledReason?: string | undefined
	dirty?: boolean
	error?: string | undefined
	size?: 'sm' | 'md' | 'lg'
	extraAction?: ReactNode
	onSubmit: () => void
	onClose: () => void
	children: ReactNode
}

const WIDTH = {
	sm: 'w-[min(28rem,calc(100vw-1.5rem))]',
	md: 'w-[min(38rem,calc(100vw-1.5rem))]',
	lg: 'w-[min(52rem,calc(100vw-1.5rem))]',
}

const focusOnMount = (node: HTMLButtonElement | null) => node?.focus()

export const FormDialog = ({
	title,
	description,
	submitLabel,
	pendingLabel,
	pending = false,
	disabled = false,
	disabledReason,
	dirty = false,
	error,
	size = 'md',
	extraAction,
	onSubmit,
	onClose,
	children,
}: FormDialogProps) => {
	const [open, setOpen] = useState(true)
	const [edited, setEdited] = useState(false)
	const [leaving, setLeaving] = useState(false)
	const [opener] = useState(() => document.activeElement)
	const form = useRef<HTMLFormElement>(null)
	const dismissed = useRef(false)

	const dismiss = () => {
		dismissed.current = true
		setOpen(false)
	}
	const requestClose = () => {
		if (pending) return
		if ((dirty || edited) && !leaving) {
			setLeaving(true)
			return
		}
		dismiss()
	}

	return (
		<Dialog open={open} onOpenChange={(next) => !next && requestClose()}>
			<DialogContent
				closeLabel={copy.close}
				className={cn('gap-0 p-0', WIDTH[size])}
				{...(description ? {} : { 'aria-describedby': undefined })}
				onOpenAutoFocus={(event) => {
					const first = form.current?.querySelector<HTMLElement>(
						'[data-autofocus], input:not([type=hidden]):not(:disabled), textarea, [role=combobox]:not(:disabled)',
					)
					if (!first) return
					event.preventDefault()
					first.focus()
				}}
				onCloseAutoFocus={(event) => {
					event.preventDefault()
					if (opener instanceof HTMLElement && opener.isConnected) opener.focus()
					if (dismissed.current) onClose()
				}}
			>
				<header className="flex flex-col gap-1 border-b px-5 pt-4 pb-3.5">
					<DialogTitle>{title}</DialogTitle>
					{description && <DialogDescription>{description}</DialogDescription>}
				</header>
				<form
					ref={form}
					noValidate
					className="flex min-h-0 flex-1 flex-col"
					onChange={() => setEdited(true)}
					onSubmit={(event) => {
						event.preventDefault()
						event.stopPropagation()
						if (!pending && !disabled) onSubmit()
					}}
				>
					<div className="flex min-h-0 flex-1 flex-col gap-5 overflow-y-auto overscroll-contain px-5 py-5">
						{children}
					</div>
					<footer className="flex flex-wrap items-center gap-x-3 gap-y-2 border-t bg-muted/40 px-5 py-3">
						{leaving ? (
							<Fragment key="leaving">
								<p role="alert" className="mr-auto text-sm">
									{copy.discard.question}
								</p>
								<Button
									type="button"
									size="sm"
									variant="destructive"
									onClick={dismiss}
								>
									{copy.discard.confirm}
								</Button>
								<Button
									type="button"
									size="sm"
									variant="outline"
									ref={focusOnMount}
									onClick={() => setLeaving(false)}
								>
									{copy.discard.keep}
								</Button>
							</Fragment>
						) : (
							<Fragment key="editing">
								<p
									aria-live="polite"
									className={cn(
										'mr-auto flex min-w-0 flex-1 items-start gap-1.5 text-xs leading-relaxed',
										error ? 'text-destructive' : 'text-muted-foreground',
									)}
								>
									{error && (
										<IconAlertTriangle
											aria-hidden="true"
											className="mt-0.5 size-3.5 shrink-0"
										/>
									)}
									{error ?? (disabled && !pending ? disabledReason : undefined)}
								</p>
								<Button
									type="button"
									size="sm"
									variant="ghost"
									disabled={pending}
									onClick={requestClose}
								>
									{copy.cancel}
								</Button>
								{extraAction}
								<Button type="submit" size="sm" disabled={disabled || pending}>
									{pending && (
										<IconLoader2
											aria-hidden="true"
											className="animate-spin motion-reduce:animate-none"
										/>
									)}
									{pending ? (pendingLabel ?? submitLabel) : submitLabel}
								</Button>
							</Fragment>
						)}
					</footer>
				</form>
			</DialogContent>
		</Dialog>
	)
}

export const DetailDialog = ({
	title,
	description,
	size = 'md',
	onClose,
	children,
}: {
	title: ReactNode
	description?: ReactNode
	size?: 'sm' | 'md' | 'lg'
	onClose: () => void
	children: ReactNode
}) => {
	const [open, setOpen] = useState(true)
	const [opener] = useState(() => document.activeElement)
	const dismissed = useRef(false)
	return (
		<Dialog
			open={open}
			onOpenChange={(next) => {
				dismissed.current = !next
				setOpen(next)
			}}
		>
			<DialogContent
				closeLabel={copy.close}
				className={cn('gap-0 p-0', WIDTH[size])}
				{...(description ? {} : { 'aria-describedby': undefined })}
				onCloseAutoFocus={(event) => {
					event.preventDefault()
					if (opener instanceof HTMLElement && opener.isConnected) opener.focus()
					if (dismissed.current) onClose()
				}}
			>
				<header className="flex flex-col gap-1 border-b px-5 pt-4 pb-3.5">
					<DialogTitle>{title}</DialogTitle>
					{description && <DialogDescription>{description}</DialogDescription>}
				</header>
				<div className="flex min-h-0 flex-1 flex-col gap-5 overflow-y-auto overscroll-contain px-5 py-5">
					{children}
				</div>
			</DialogContent>
		</Dialog>
	)
}
