import { Dialog, DialogContent, DialogDescription, DialogTitle } from '@ui/dialog'

import { SHORTCUTS, shortcutKeys } from '../engine/shortcuts'
import { workbenchCopy } from '../copy'

type ShortcutsDialogProps = {
	open: boolean
	onClose: () => void
}

const ShortcutList = () => {
	const copy = workbenchCopy.shortcuts
	const rows = [
		...copy.gestures,
		...SHORTCUTS.map((shortcut) => ({
			label: copy.actions[shortcut.id],
			keys: shortcutKeys(shortcut),
		})),
	]
	return (
		<ul className="flex min-h-0 flex-col gap-1 overflow-y-auto">
			{rows.map(({ label, keys }) => (
				<li key={label} className="flex items-center justify-between gap-4 py-1">
					<span className="text-sm">{label}</span>
					<span className="flex shrink-0 gap-1">
						{keys.map((key) => (
							<kbd
								key={key}
								className="min-w-6 rounded border bg-muted px-1.5 py-0.5 text-center font-data text-xs"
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
	const copy = workbenchCopy.shortcuts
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
