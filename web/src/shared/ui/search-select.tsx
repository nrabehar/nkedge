import { IconCheck, IconChevronDown, IconSearch } from '@tabler/icons-react'
import { Popover } from 'radix-ui'
import { useId, useState } from 'react'
import type { KeyboardEvent, ReactNode } from 'react'

import { cn } from '$/cn'
import { matchesText } from '$/listing'

import { commonCopy as copy } from '@/shared/copy'

import { Listbox, ListboxOption } from './listbox'

export type FlatOption = {
	value: string
	label: string
	group?: string | undefined
	disabled?: boolean | undefined
}

type SearchSelectProps = {
	options: readonly FlatOption[]
	value: string | undefined
	onValueChange: ((value: string) => void) | undefined
	triggerClass: string
	trigger?: ReactNode
	id?: string | undefined
	disabled?: boolean | undefined
	placeholder?: string | undefined
	'aria-label'?: string | undefined
	'aria-invalid'?: boolean | undefined
	'aria-describedby'?: string | undefined
}

const MOVES: Readonly<Record<string, number>> = { ArrowDown: 1, ArrowUp: -1 }

const keepInView = (option: HTMLElement | null) => option?.scrollIntoView({ block: 'nearest' })

const Choices = ({
	options,
	value,
	label,
	onPick,
}: {
	options: readonly FlatOption[]
	value: string | undefined
	label: string | undefined
	onPick: (value: string) => void
}) => {
	const listId = useId()
	const [query, setQuery] = useState('')
	const [active, setActive] = useState(() =>
		Math.max(
			0,
			options.findIndex((option) => option.value === value),
		),
	)
	const found = options.filter((option) => matchesText(option.label, query))
	const current = Math.min(active, Math.max(found.length - 1, 0))

	const onKeyDown = (event: KeyboardEvent<HTMLInputElement>) => {
		const move = MOVES[event.key]
		if (move !== undefined && found.length > 0) {
			event.preventDefault()
			setActive((current + move + found.length) % found.length)
			return
		}
		if (event.key !== 'Enter') return
		event.preventDefault()
		const option = found[current]
		if (option && !option.disabled) onPick(option.value)
	}

	return (
		<>
			<div className="flex items-center gap-2 border-b px-3">
				<IconSearch aria-hidden="true" className="size-4 shrink-0 text-muted-foreground" />
				<input
					role="combobox"
					aria-label={label ? `${copy.search}: ${label}` : copy.search}
					aria-expanded="true"
					aria-controls={listId}
					aria-autocomplete="list"
					aria-activedescendant={found[current] ? `${listId}-${current}` : undefined}
					placeholder={copy.searchOptions(options.length)}
					value={query}
					onKeyDown={onKeyDown}
					onChange={(event) => {
						event.stopPropagation()
						setQuery(event.target.value)
						setActive(0)
					}}
					className="h-10 w-full min-w-0 bg-transparent text-sm outline-none placeholder:text-muted-foreground"
				/>
			</div>
			{found.length === 0 && (
				<p role="status" className="px-3 py-4 text-sm text-muted-foreground">
					{copy.noOption(query.trim())}
				</p>
			)}
			<Listbox id={listId} aria-label={label} className="min-h-0 flex-1 overflow-y-auto p-1">
				{found.map((option, index) => (
					<div key={option.value} role="presentation">
						{option.group && option.group !== found[index - 1]?.group && (
							<p className="px-2 pt-2 pb-1 text-xs font-medium text-muted-foreground">
								{option.group}
							</p>
						)}
						<ListboxOption
							id={`${listId}-${index}`}
							selected={option.value === value}
							aria-disabled={option.disabled}
							ref={index === current ? keepInView : undefined}
							onPointerMove={() => setActive(index)}
							onMouseDown={(event) => event.preventDefault()}
							onClick={() => !option.disabled && onPick(option.value)}
							className={cn(
								'flex cursor-pointer items-center justify-between gap-3 rounded-md px-2 py-1.5 text-sm',
								index === current && 'bg-accent text-accent-foreground',
								option.disabled && 'cursor-default opacity-50',
							)}
						>
							{option.label}
							{option.value === value && (
								<IconCheck aria-hidden="true" className="size-3.5 shrink-0" />
							)}
						</ListboxOption>
					</div>
				))}
			</Listbox>
		</>
	)
}

export const SearchSelect = ({
	options,
	value,
	onValueChange,
	triggerClass,
	trigger,
	id,
	disabled,
	placeholder,
	'aria-label': ariaLabel,
	'aria-invalid': ariaInvalid,
	'aria-describedby': ariaDescribedBy,
}: SearchSelectProps) => {
	const [open, setOpen] = useState(false)
	const chosen = options.find((option) => option.value === value)
	return (
		<Popover.Root open={open} onOpenChange={setOpen}>
			<Popover.Trigger
				id={id}
				type="button"
				disabled={disabled}
				aria-label={ariaLabel && chosen ? `${ariaLabel}: ${chosen.label}` : ariaLabel}
				aria-invalid={ariaInvalid}
				aria-describedby={ariaDescribedBy}
				data-slot="select-trigger"
				data-placeholder={chosen ? undefined : ''}
				className={triggerClass}
			>
				{trigger ?? (
					<>
						<span>{chosen?.label ?? placeholder}</span>
						<IconChevronDown className="size-4 shrink-0 text-muted-foreground" />
					</>
				)}
			</Popover.Trigger>
			<Popover.Portal>
				<Popover.Content
					align="start"
					sideOffset={4}
					collisionPadding={8}
					className="z-50 flex max-h-[min(22rem,var(--radix-popover-content-available-height))] w-[max(var(--radix-popover-trigger-width),17rem)] origin-(--radix-popover-content-transform-origin) flex-col overflow-hidden rounded-lg bg-popover text-popover-foreground shadow-md ring-1 ring-foreground/10 duration-100 data-[state=open]:animate-in data-[state=open]:fade-in-0 data-[state=open]:zoom-in-95"
				>
					<Choices
						options={options}
						value={value}
						label={ariaLabel}
						onPick={(next) => {
							onValueChange?.(next)
							setOpen(false)
						}}
					/>
				</Popover.Content>
			</Popover.Portal>
		</Popover.Root>
	)
}
