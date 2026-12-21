import { Dialog, DialogContent, DialogDescription, DialogTitle } from '@ui/dialog'

import { SHORTCUTS, shortcutKeys } from '../engine/shortcuts'
import { useWorkbenchCopy } from '../locales'

type ShortcutsDialogProps = {
	open: boolean
	onClose: () => void
}

const ShortcutList = () => {
	const { shortcuts: copy } = useWorkbenchCopy()
	return (
		<ul className="flex flex-col gap-1">
			{SHORTCUTS.map((shortcut) => (
				<li key={shortcut.id} className="flex items-center justify-between gap-4 py-1">
					<span className="text-sm">{copy.actions[shortcut.id]}</span>
					<span className="flex gap-1">
						{shortcutKeys(shortcut).map((key) => (
							<kbd
								key={key}
								className="min-w-6 rounded border bg-muted px-1.5 py-0.5 text-center font-mono text-xs"
							>
								{key}
							</kbd>
						))}
					</span>
				</li>
			))}
		</ul>
	)
}

export const ShortcutsDialog = ({ open, onClose }: ShortcutsDialogProps) => {
	const { shortcuts: copy } = useWorkbenchCopy()
	return (
		<Dialog open={open} onOpenChange={(next) => !next && onClose()}>
			<DialogContent closeLabel={copy.close} className="sm:max-w-md">
				<DialogTitle>{copy.title}</DialogTitle>
				<DialogDescription>{copy.description}</DialogDescription>
				<ShortcutList />
			</DialogContent>
		</Dialog>
	)
}
