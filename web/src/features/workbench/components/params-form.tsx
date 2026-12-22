import { plainValue, SOURCE_NAMES } from '@nkedge/script'
import type { ParamDefinition, Value } from '@nkedge/script'
import { Fragment, useState } from 'react'

import { cn } from '$/cn'

import { Input } from '@ui/input'
import { Select } from '@ui/select'

import { useWorkbenchCopy } from '../locales'

import { RgbaInput } from './rgba-input'

type ParamsFormProps = {
	definitions: readonly ParamDefinition[]
	values: Readonly<Record<string, Value>>
	onChange: (name: string, value: Value) => void
}

const toTime = (digits: string): string => `${digits.slice(0, 2)}:${digits.slice(2, 4)}`

const fromTime = (time: string): string => time.replace(':', '')

const SessionInput = ({
	id,
	value,
	onChange,
}: {
	id: string
	value: string
	onChange: (value: string) => void
}) => {
	const { settings: copy } = useWorkbenchCopy()
	const [from = '0000', to = '2400'] = value.split('-')
	return (
		<span className="inline-flex items-center gap-1.5">
			<Input
				id={id}
				type="time"
				aria-label={copy.sessionFrom}
				value={toTime(from)}
				onChange={(event) =>
					event.target.value && onChange(`${fromTime(event.target.value)}-${to}`)
				}
			/>
			<span aria-hidden className="text-muted-foreground">
				–
			</span>
			<Input
				type="time"
				aria-label={copy.sessionTo}
				value={toTime(to)}
				onChange={(event) =>
					event.target.value && onChange(`${from}-${fromTime(event.target.value)}`)
				}
			/>
		</span>
	)
}

const Control = ({
	definition,
	value,
	onChange,
}: {
	definition: ParamDefinition
	value: Value
	onChange: (value: Value) => void
}) => {
	const id = `param-${definition.name}`
	switch (definition.kind) {
		case 'bool':
			return (
				<input
					id={id}
					type="checkbox"
					checked={value === true}
					onChange={(event) => onChange(event.target.checked)}
					className="size-4 cursor-pointer accent-(--ring)"
				/>
			)
		case 'color':
			return (
				<RgbaInput
					id={id}
					label={definition.label}
					value={typeof value === 'number' ? value : 0}
					onChange={onChange}
				/>
			)
		case 'percent':
			return (
				<span className="relative inline-flex w-full">
					<Input
						id={id}
						type="number"
						value={typeof value === 'number' ? value : ''}
						min={definition.min}
						max={definition.max}
						step={definition.step ?? 'any'}
						className="pr-7"
						onChange={(event) => {
							const next = event.target.valueAsNumber
							if (!Number.isNaN(next)) onChange(next)
						}}
					/>
					<span
						aria-hidden
						className="pointer-events-none absolute inset-y-0 right-2.5 flex items-center text-sm text-muted-foreground"
					>
						%
					</span>
				</span>
			)
		case 'session':
			return (
				<SessionInput id={id} value={String(plainValue(value) ?? '')} onChange={onChange} />
			)
		case 'source':
		case 'choice': {
			const options = definition.kind === 'source' ? SOURCE_NAMES : (definition.options ?? [])
			return (
				<Select
					id={id}
					value={String(plainValue(value) ?? '')}
					onValueChange={(next) => onChange(next)}
				>
					{options.map((option) => (
						<option key={option} value={option}>
							{option}
						</option>
					))}
				</Select>
			)
		}
		case 'text':
			return (
				<Input
					id={id}
					value={String(plainValue(value) ?? '')}
					onChange={(event) => onChange(event.target.value)}
				/>
			)
		default:
			return (
				<Input
					id={id}
					type="number"
					value={typeof value === 'number' ? value : ''}
					min={definition.min}
					max={definition.max}
					step={definition.step ?? (definition.kind === 'int' ? 1 : 'any')}
					onChange={(event) => {
						const next = event.target.valueAsNumber
						if (!Number.isNaN(next)) onChange(next)
					}}
				/>
			)
	}
}

const Field = ({
	definition,
	values,
	onChange,
}: {
	definition: ParamDefinition
	values: Readonly<Record<string, Value>>
	onChange: (name: string, value: Value) => void
}) => (
	<>
		<label
			htmlFor={`param-${definition.name}`}
			title={definition.tooltip}
			className="truncate text-sm"
		>
			{definition.label}
		</label>
		<div className="flex justify-end">
			<Control
				definition={definition}
				value={values[definition.name] ?? definition.defaultValue}
				onChange={(value) => onChange(definition.name, value)}
			/>
		</div>
	</>
)

type Tab = 'inputs' | 'style'

const tabOf = (definition: ParamDefinition): Tab =>
	definition.tab === 'style' || definition.tab === 'inputs'
		? definition.tab
		: definition.kind === 'color'
			? 'style'
			: 'inputs'

type Row = { key: string; group: string | undefined; items: ParamDefinition[] }

const rowsOf = (definitions: readonly ParamDefinition[]): Row[] => {
	const rows: Row[] = []
	for (const definition of definitions) {
		const last = rows.at(-1)
		if (definition.inline && last && last.items[0]?.inline === definition.inline) {
			last.items.push(definition)
			continue
		}
		rows.push({ key: definition.name, group: definition.group, items: [definition] })
	}
	return rows
}

export const ParamsForm = ({ definitions, values, onChange }: ParamsFormProps) => {
	const { settings: copy } = useWorkbenchCopy()
	const tabs = (['inputs', 'style'] as const).filter((tab) =>
		definitions.some((definition) => tabOf(definition) === tab),
	)
	const [chosen, setChosen] = useState<Tab>('inputs')
	const active = tabs.includes(chosen) ? chosen : (tabs[0] ?? 'inputs')
	const rows = rowsOf(definitions.filter((definition) => tabOf(definition) === active))
	return (
		<div className="grid gap-3">
			{tabs.length > 1 && (
				<div role="tablist" className="flex gap-4 border-b">
					{tabs.map((tab) => (
						<button
							key={tab}
							type="button"
							role="tab"
							aria-selected={tab === active}
							onClick={() => setChosen(tab)}
							className={cn(
								'-mb-px cursor-pointer border-b-2 px-0.5 pb-2 text-sm font-medium outline-none focus-visible:text-foreground',
								tab === active
									? 'border-foreground text-foreground'
									: 'border-transparent text-muted-foreground hover:text-foreground',
							)}
						>
							{copy.tabs[tab]}
						</button>
					))}
				</div>
			)}
			{rows.map((row, index) => {
				const heading = row.group !== rows[index - 1]?.group ? row.group : undefined
				return (
					<Fragment key={row.key}>
						{heading && (
							<h4 className="mt-2 text-xs font-medium tracking-wide text-muted-foreground uppercase">
								{heading}
							</h4>
						)}
						<div
							className={cn(
								'grid items-center gap-3',
								row.items.length === 1
									? 'grid-cols-[1fr_11rem]'
									: 'grid-cols-[minmax(0,6rem)_1fr]',
							)}
						>
							{row.items.length === 1 && row.items[0] ? (
								<Field
									definition={row.items[0]}
									values={values}
									onChange={onChange}
								/>
							) : (
								<>
									<span className="truncate text-sm">{row.items[0]?.label}</span>
									<div className="flex items-center justify-end gap-2">
										{row.items.map((definition) => (
											<Control
												key={definition.name}
												definition={definition}
												value={
													values[definition.name] ??
													definition.defaultValue
												}
												onChange={(value) =>
													onChange(definition.name, value)
												}
											/>
										))}
									</div>
								</>
							)}
						</div>
					</Fragment>
				)
			})}
		</div>
	)
}
