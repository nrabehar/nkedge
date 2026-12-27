import { IconX } from '@tabler/icons-react'
import { useQuery } from '@tanstack/react-query'
import { useId, useState } from 'react'
import type { KeyboardEvent } from 'react'

import { useDebounced } from '$/use-debounced'
import { cn } from '$/cn'
import { Button } from '@ui/button'
import { inputClass } from '@ui/input'
import { Listbox, ListboxOption } from '@ui/listbox'

import { accessApi, type Labelled } from '../api/access-api'
import { accessCopy as copy } from '../copy'

export const EntityPicker = ({
	type,
	value,
	label,
	onChange,
}: {
	type: string
	value: Labelled | null
	label: string
	onChange: (value: Labelled | null) => void
}) => {
	const id = useId()
	const listId = `${id}-list`
	const [text, setText] = useState('')
	const [open, setOpen] = useState(false)
	const [active, setActive] = useState(0)
	const query = useDebounced(text, 200)
	const results = useQuery({
		queryKey: ['access', 'objects', type, query],
		queryFn: () => accessApi.objects(type, query),
		enabled: open && value === null,
		staleTime: 10_000,
	})

	if (value) {
		return (
			<div className="flex h-8 items-center justify-between gap-2 rounded-lg border px-2.5 text-sm">
				<span className="truncate">{value.label}</span>
				<Button
					type="button"
					variant="ghost"
					size="icon-xs"
					aria-label={`${copy.common.cancel} ${value.label}`}
					onClick={() => onChange(null)}
				>
					<IconX />
				</Button>
			</div>
		)
	}

	const options = open ? (results.data ?? []) : []
	const current = Math.min(active, Math.max(options.length - 1, 0))
	const pick = (option: Labelled | undefined) => {
		if (!option) return
		onChange(option)
		setText('')
		setOpen(false)
	}
	const onKeyDown = (event: KeyboardEvent<HTMLInputElement>) => {
		const moves: Record<string, number> = { ArrowDown: 1, ArrowUp: -1 }
		const move = moves[event.key]
		if (move !== undefined && options.length > 0) {
			event.preventDefault()
			setActive((current + move + options.length) % options.length)
		} else if (event.key === 'Enter' && options.length > 0) {
			event.preventDefault()
			pick(options[current])
		} else if (event.key === 'Escape') {
			setOpen(false)
		}
	}

	return (
		<div className="relative">
			<input
				role="combobox"
				aria-label={label}
				aria-expanded={options.length > 0}
				aria-controls={listId}
				aria-autocomplete="list"
				aria-activedescendant={
					options[current] ? `${listId}-${String(current)}` : undefined
				}
				placeholder={copy.grants.pick}
				value={text}
				className={inputClass}
				onFocus={() => setOpen(true)}
				onBlur={() => setOpen(false)}
				onKeyDown={onKeyDown}
				onChange={(event) => {
					setText(event.target.value)
					setActive(0)
					setOpen(true)
				}}
			/>
			{open && results.data?.length === 0 && (
				<output className="absolute z-20 mt-1 w-full rounded-lg bg-popover px-3 py-2.5 text-sm text-muted-foreground shadow-lg ring-1 ring-foreground/10">
					{copy.grants.noResult}
				</output>
			)}
			{options.length > 0 && (
				<Listbox
					id={listId}
					aria-label={label}
					className="absolute z-20 mt-1 max-h-64 w-full overflow-y-auto rounded-lg bg-popover p-1 text-sm shadow-lg ring-1 ring-foreground/10"
				>
					{options.map((option, index) => (
						<ListboxOption
							key={option.id}
							id={`${listId}-${String(index)}`}
							selected={index === current}
							className={cn(
								'cursor-pointer truncate rounded-md px-2 py-1.5',
								index === current && 'bg-accent',
							)}
							onPointerMove={() => setActive(index)}
							onMouseDown={(event) => event.preventDefault()}
							onClick={() => pick(option)}
						>
							{option.label}
						</ListboxOption>
					))}
				</Listbox>
			)}
		</div>
	)
}
