import { icons } from '@nkedge/icons'
import type { IconName } from '@nkedge/icons'
import { useState } from 'react'
import type { ReactNode } from 'react'

import { Button } from '@ui/button'
import { Input } from '@ui/input'

import { nkIcon } from '@/shared/icons/nk-icon'

import { adminCopy as copy } from '../copy'

const ALL_NAMES = Object.keys(icons)

const isIconName = (value: string): value is IconName => value in icons

interface IconPickerProps {
	label: string
	value: string
	names?: readonly string[]
	onChange: (value: string) => void
}

const GLYPHS = new Map<string, ReactNode>(
	ALL_NAMES.filter(isIconName).map((name) => {
		const Icon = nkIcon(name)
		return [name, <Icon key={name} className="size-5" />]
	}),
)

export const Glyph = ({ name }: { name: string }) => GLYPHS.get(name) ?? <span className="size-5" />

export const IconPicker = ({ label, value, names = ALL_NAMES, onChange }: IconPickerProps) => {
	const [open, setOpen] = useState(false)
	const [filter, setFilter] = useState('')
	const needle = filter.trim().toLowerCase()
	const shown = names.filter((name) => name.toLowerCase().includes(needle))

	return (
		<div className="relative flex flex-col gap-1 text-xs text-muted-foreground">
			<span>{label}</span>
			<Button
				type="button"
				variant="outline"
				size="sm"
				className="h-8 w-44 justify-start gap-2"
				onClick={() => setOpen(!open)}
			>
				<Glyph name={value} />
				<span className="truncate">{value === '' ? copy.library.noIcon : value}</span>
			</Button>
			{open && (
				<div className="absolute top-full left-0 z-20 mt-1 flex w-80 flex-col gap-2 rounded-lg border bg-popover p-2 text-popover-foreground shadow-lg">
					<Input
						placeholder={copy.library.searchIcon}
						value={filter}
						onChange={(event) => setFilter(event.target.value)}
					/>
					<div className="grid max-h-60 grid-cols-6 gap-1 overflow-y-auto">
						{shown.map((name) => (
							<button
								key={name}
								type="button"
								title={name}
								aria-label={name}
								aria-pressed={name === value}
								onClick={() => {
									onChange(name)
									setOpen(false)
								}}
								className="flex size-10 cursor-pointer items-center justify-center rounded-md hover:bg-muted aria-pressed:bg-primary aria-pressed:text-primary-foreground"
							>
								<Glyph name={name} />
							</button>
						))}
					</div>
					<Button
						type="button"
						variant="ghost"
						size="sm"
						onClick={() => {
							onChange('')
							setOpen(false)
						}}
					>
						{copy.library.noIcon}
					</Button>
				</div>
			)}
		</div>
	)
}
