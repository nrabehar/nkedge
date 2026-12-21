import { IconChevronDown, IconSearch } from '@tabler/icons-react'
import { useState } from 'react'

import { cn } from '$/cn'
import {
	DropdownMenu,
	DropdownMenuContent,
	DropdownMenuItem,
	DropdownMenuLabel,
	DropdownMenuTrigger,
} from '@ui/dropdown-menu'
import { Input } from '@ui/input'

import { CURRENCIES, matchesCurrency } from '../engine/currencies'
import { useWorkbenchCopy } from '../locales'

type Props = {
	native: string
	value: string | undefined
	pending: boolean
	onChange: (code: string | undefined) => void
}

type ItemsProps = {
	filter: string
	current: string
	native: string
	onChange: (code: string | undefined) => void
}

const CurrencyItems = ({ filter, current, native, onChange }: ItemsProps) => {
	const { unit: copy } = useWorkbenchCopy()
	const items = CURRENCIES.filter((item) => matchesCurrency(item, filter))
	return (
		<>
			{items.map((item) => (
				<DropdownMenuItem
					key={item.code}
					onClick={() => onChange(item.code === native ? undefined : item.code)}
					className={cn(item.code === current && 'bg-muted')}
				>
					<span className="flex size-6 shrink-0 items-center justify-center rounded-full bg-muted text-[10px] font-semibold">
						{item.code.slice(0, 2)}
					</span>
					<span className="flex flex-col">
						<span className="text-sm font-medium">{item.code}</span>
						<span className="text-xs text-muted-foreground">{item.name}</span>
					</span>
				</DropdownMenuItem>
			))}
			{items.length === 0 && (
				<p className="px-2 py-3 text-center text-sm text-muted-foreground">{copy.empty}</p>
			)}
		</>
	)
}

export const CurrencyUnit = ({ native, value, pending, onChange }: Props) => {
	const { unit: copy } = useWorkbenchCopy()
	const [filter, setFilter] = useState('')
	const current = value ?? native
	return (
		<DropdownMenu onOpenChange={() => setFilter('')}>
			<DropdownMenuTrigger
				aria-label={copy.title}
				className={cn(
					'flex h-6 cursor-pointer items-center gap-1 rounded-md border bg-background px-1.5 text-xs font-medium outline-none hover:bg-muted focus-visible:ring-2 focus-visible:ring-ring',
					pending && 'text-muted-foreground',
				)}
			>
				{current}
				<IconChevronDown className="size-3" />
			</DropdownMenuTrigger>
			<DropdownMenuContent align="end" className="max-h-96 w-64 overflow-y-auto">
				<DropdownMenuLabel>{copy.title}</DropdownMenuLabel>
				<div className="relative px-1 pb-1">
					<IconSearch className="pointer-events-none absolute top-2 left-3 size-4 text-muted-foreground" />
					<Input
						value={filter}
						onChange={(event) => setFilter(event.target.value)}
						onKeyDown={(event) => event.stopPropagation()}
						placeholder={copy.search}
						aria-label={copy.search}
						className="pl-8"
					/>
				</div>
				<CurrencyItems
					filter={filter}
					current={current}
					native={native}
					onChange={onChange}
				/>
			</DropdownMenuContent>
		</DropdownMenu>
	)
}
