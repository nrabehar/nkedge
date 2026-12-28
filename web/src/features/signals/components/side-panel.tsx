import { useState, type ReactNode } from 'react'

import { Dialog, DialogContent, DialogDescription, DialogTitle } from '@ui/dialog'

type SidePanelProps = {
	title: ReactNode
	description: ReactNode
	closeLabel: string
	onClose: () => void
	children: ReactNode
}

export const SidePanel = ({
	title,
	description,
	closeLabel,
	onClose,
	children,
}: SidePanelProps) => {
	const [open, setOpen] = useState(true)
	const [opener] = useState(() => document.activeElement)
	return (
		<Dialog open={open} onOpenChange={setOpen}>
			<DialogContent
				closeLabel={closeLabel}
				onCloseAutoFocus={(event) => {
					event.preventDefault()
					if (opener instanceof HTMLElement && opener.isConnected) opener.focus()
					onClose()
				}}
				className="top-0 right-0 left-auto flex h-dvh max-h-dvh w-[min(32rem,100vw)] translate-x-0 translate-y-0 gap-0 rounded-none border-l p-0 data-open:zoom-in-100 data-open:slide-in-from-right-8 data-closed:zoom-out-100 data-closed:slide-out-to-right-8 sm:rounded-l-xl"
			>
				<div className="flex min-h-0 flex-1 flex-col gap-7 overflow-y-auto overscroll-contain p-5 sm:p-6">
					<header className="flex flex-col gap-1.5 pr-8">
						<DialogTitle className="pr-0 text-2xl font-semibold tracking-tight">
							{title}
						</DialogTitle>
						<DialogDescription asChild>
							<div>{description}</div>
						</DialogDescription>
					</header>
					{children}
				</div>
			</DialogContent>
		</Dialog>
	)
}

export const PanelSection = ({ title, children }: { title: string; children: ReactNode }) => (
	<section className="flex flex-col gap-2.5">
		<h3 className="font-medium">{title}</h3>
		{children}
	</section>
)

export const PanelFacts = ({
	facts,
}: {
	facts: readonly { label: string; value: ReactNode }[]
}) => (
	<dl className="flex flex-col divide-y">
		{facts.map(({ label, value }) => (
			<div key={label} className="flex items-baseline justify-between gap-4 py-2 text-sm">
				<dt className="text-muted-foreground">{label}</dt>
				<dd className="text-right font-medium tabular-nums">{value}</dd>
			</div>
		))}
	</dl>
)
