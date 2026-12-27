import { IconChevronDown, IconPlus, IconStar, IconStarFilled } from '@tabler/icons-react'
import { useState } from 'react'

import { cn } from '$/cn'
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
import { Select } from '@ui/select'

import { barIntervals, customInterval, menuGroups } from '../engine/interval-groups'
import { infoOf, orderOf } from '../engine/resolutions'
import type { ResolutionCode, ResolutionInfo, ResolutionUnit } from '../engine/resolutions'
import { workbenchCopy } from '../copy'
import { useNativeResolutions } from '../hooks/use-native-resolutions'
import { intervalFavoritesStore, useIntervalFavorites } from '../state/interval-favorites-store'

const UNITS: readonly ResolutionUnit[] = ['T', 'S', 'M', 'H', 'D', 'W', 'MN']

type Props = { resolution: ResolutionCode; onResolution: (code: ResolutionCode) => void }

const CustomDialog = ({
	open,
	onOpenChange,
	onAdd,
}: {
	open: boolean
	onOpenChange: (open: boolean) => void
	onAdd: (code: ResolutionCode) => void
}) => {
	const { intervals: copy, chartSettings } = workbenchCopy
	const [count, setCount] = useState('5')
	const [unit, setUnit] = useState<ResolutionUnit>('M')
	const code = customInterval(unit, Number(count))
	return (
		<Dialog open={open} onOpenChange={onOpenChange}>
			<DialogContent
				closeLabel={chartSettings.close}
				className="w-[min(24rem,calc(100vw-2rem))]"
			>
				<DialogTitle>{copy.customTitle}</DialogTitle>
				<DialogDescription>{copy.customDescription}</DialogDescription>
				<form
					className="flex flex-col gap-3"
					onSubmit={(event) => {
						event.preventDefault()
						if (!code) return
						onAdd(code)
						onOpenChange(false)
					}}
				>
					<div className="grid grid-cols-[6rem_1fr] items-center gap-3 text-sm">
						<label htmlFor="interval-count">{copy.count}</label>
						<Input
							id="interval-count"
							type="number"
							min={1}
							step={1}
							value={count}
							onChange={(event) => setCount(event.target.value)}
							aria-invalid={code === undefined}
						/>
						<label htmlFor="interval-unit">{copy.unit}</label>
						<Select
							id="interval-unit"
							value={unit}
							onValueChange={(raw) => {
								const next = UNITS.find((item) => item === raw)
								if (next) setUnit(next)
							}}
						>
							{UNITS.map((item) => (
								<option key={item} value={item}>
									{copy.units[item]}
								</option>
							))}
						</Select>
					</div>
					<p
						className={cn(
							'h-4 text-xs',
							code ? 'text-muted-foreground' : 'text-destructive',
						)}
					>
						{code ? copy.name[unit](Number(count)) : copy.invalid}
					</p>
					<div className="flex justify-end gap-2">
						<Button
							type="button"
							variant="outline"
							size="sm"
							onClick={() => onOpenChange(false)}
						>
							{copy.cancel}
						</Button>
						<Button type="submit" size="sm" disabled={!code}>
							{copy.add}
						</Button>
					</div>
				</form>
			</DialogContent>
		</Dialog>
	)
}

export const IntervalPicker = ({ resolution, onResolution }: Props) => {
	const { toolbar, intervals: copy } = workbenchCopy
	const favorites = useIntervalFavorites()
	useNativeResolutions()
	const [adding, setAdding] = useState(false)
	const shown = barIntervals(favorites)
	const current = infoOf(resolution)
	const extra = current && !shown.some((info) => info.code === current.code) ? current : undefined
	const bar: ResolutionInfo[] = extra
		? [...shown, extra].toSorted((a, b) => orderOf(a) - orderOf(b))
		: shown

	return (
		<fieldset className="m-0 flex relative items-center no-scrollbar gap-0.5 overflow-x-auto rounded-md border-0 bg-muted/50 p-0.5">
			<legend className="sr-only">{toolbar.resolution}</legend>
			{bar.map((item) => (
				<Button
					key={item.code}
					aria-pressed={resolution === item.code}
					variant="ghost"
					size="sm"
					onClick={() => onResolution(item.code)}
					className={cn(
						'h-7 px-1.5 font-data text-xs min-[1720px]:px-2',
						resolution === item.code
							? 'bg-background text-foreground shadow-[0_0_0_1px_var(--border)] hover:bg-background'
							: 'text-muted-foreground hover:bg-transparent hover:text-foreground',
					)}
				>
					{item.label}
				</Button>
			))}
			<DropdownMenu>
				<DropdownMenuTrigger asChild>
					<Button
						variant="ghost"
						size="icon-sm"
						aria-label={toolbar.moreIntervals}
						className="text-muted-foreground"
					>
						<IconChevronDown />
					</Button>
				</DropdownMenuTrigger>
				<DropdownMenuContent className="max-h-96 w-60">
					<DropdownMenuItem onSelect={() => setAdding(true)}>
						<IconPlus /> {copy.addCustom}
					</DropdownMenuItem>
					{menuGroups(favorites).map(({ group, items }) => (
						<div key={group}>
							<DropdownMenuSeparator />
							<DropdownMenuLabel>{copy.groups[group]}</DropdownMenuLabel>
							{items.map((item) => {
								const name = copy.name[item.unit](item.count)
								const starred = favorites.includes(item.code)
								return (
									<DropdownMenuItem
										key={item.code}
										onSelect={() => onResolution(item.code)}
										className={cn(
											'justify-between',
											resolution === item.code && 'bg-accent',
										)}
									>
										{name}
										<button
											type="button"
											aria-label={
												starred ? copy.unstar(name) : copy.star(name)
											}
											aria-pressed={starred}
											onPointerDown={(event) => event.stopPropagation()}
											onPointerUp={(event) => event.stopPropagation()}
											onClick={(event) => {
												event.stopPropagation()
												intervalFavoritesStore.toggle(item.code)
											}}
											className="inline-flex size-6 cursor-pointer items-center justify-center rounded text-muted-foreground hover:text-foreground"
										>
											{starred ? (
												<IconStarFilled className="size-4" />
											) : (
												<IconStar className="size-4" />
											)}
										</button>
									</DropdownMenuItem>
								)
							})}
						</div>
					))}
				</DropdownMenuContent>
			</DropdownMenu>
			<CustomDialog
				open={adding}
				onOpenChange={setAdding}
				onAdd={(code) => {
					intervalFavoritesStore.add(code)
					onResolution(code)
				}}
			/>
		</fieldset>
	)
}
