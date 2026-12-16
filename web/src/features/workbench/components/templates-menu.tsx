import { IconLayoutGrid, IconTrash } from '@tabler/icons-react'
import { useState } from 'react'

import { Button } from '@ui/button'
import { Dialog, DialogContent, DialogDescription, DialogTitle } from '@ui/dialog'
import {
	DropdownMenu,
	DropdownMenuContent,
	DropdownMenuItem,
	DropdownMenuLabel,
	DropdownMenuSeparator,
	DropdownMenuTrigger,
} from '@ui/dropdown-menu'
import { Input } from '@ui/input'
import { Tooltip, TooltipContent, TooltipTrigger } from '@ui/tooltip'

import { useWorkbenchCopy } from '../locales'
import type { Template } from '../state/workbench-state'

type TemplatesMenuProps = {
	templates: readonly Template[]
	onSave: (name: string) => void
	onApply: (id: string) => void
	onRemove: (id: string) => void
}

export const TemplatesMenu = ({ templates, onSave, onApply, onRemove }: TemplatesMenuProps) => {
	const { templates: copy } = useWorkbenchCopy()
	const [naming, setNaming] = useState(false)
	const [name, setName] = useState('')

	const submit = () => {
		if (name.trim() === '') return
		onSave(name)
		setName('')
		setNaming(false)
	}

	return (
		<>
			<DropdownMenu>
				<Tooltip>
					<TooltipTrigger asChild>
						<DropdownMenuTrigger asChild>
							<Button variant="ghost" size="icon" aria-label={copy.title}>
								<IconLayoutGrid />
							</Button>
						</DropdownMenuTrigger>
					</TooltipTrigger>
					<TooltipContent>{copy.title}</TooltipContent>
				</Tooltip>
				<DropdownMenuContent align="end" className="w-56">
					<DropdownMenuLabel>{copy.title}</DropdownMenuLabel>
					{templates.length === 0 && (
						<p className="px-2 py-1.5 text-xs text-muted-foreground">{copy.empty}</p>
					)}
					{templates.map((template) => (
						<div key={template.id} className="flex items-center">
							<DropdownMenuItem
								className="flex-1"
								onSelect={() => onApply(template.id)}
							>
								{template.name}
							</DropdownMenuItem>
							<Button
								variant="ghost"
								size="icon-xs"
								aria-label={copy.remove(template.name)}
								onClick={() => onRemove(template.id)}
							>
								<IconTrash />
							</Button>
						</div>
					))}
					<DropdownMenuSeparator />
					<DropdownMenuItem onSelect={() => setNaming(true)}>
						{copy.save}
					</DropdownMenuItem>
				</DropdownMenuContent>
			</DropdownMenu>
			<Dialog open={naming} onOpenChange={setNaming}>
				<DialogContent closeLabel={copy.close} className="w-[min(24rem,calc(100vw-2rem))]">
					<DialogTitle>{copy.save}</DialogTitle>
					<DialogDescription>{copy.description}</DialogDescription>
					<form
						className="flex flex-col gap-3"
						onSubmit={(event) => {
							event.preventDefault()
							submit()
						}}
					>
						<Input
							value={name}
							onChange={(event) => setName(event.target.value)}
							placeholder={copy.placeholder}
							aria-label={copy.placeholder}
						/>
						<Button type="submit" disabled={name.trim() === ''}>
							{copy.confirm}
						</Button>
					</form>
				</DialogContent>
			</Dialog>
		</>
	)
}
