import { useState } from 'react'

import { cn } from '$/cn'
import { Field } from '@ui/field'
import { Segmented } from '@ui/segmented'
import { Select } from '@ui/select'
import { IconChevronRight } from '@tabler/icons-react'

import { journalCopy } from '../copy'
import {
	IMPORT_FIELDS,
	REQUIRED_FIELDS,
	type Columns,
	type DetectedTable,
} from '../engine/import-columns'
import type { DateOrder, ImportOptions, Zone } from '../engine/import-trades'

const copy = journalCopy.importer
const ZONES: readonly number[] = Array.from({ length: 27 }, (_, index) => index - 12)
const ORDERS = [
	{ value: 'day', label: copy.dayFirst },
	{ value: 'month', label: copy.monthFirst },
] as const satisfies readonly { value: DateOrder; label: string }[]

const zoneOf = (value: string): Zone =>
	value === 'local' || value === 'broker' ? value : Number(value)

const zoneName = (hours: number): string =>
	hours === 0 ? 'UTC' : `UTC${hours > 0 ? '+' : '−'}${Math.abs(hours)}`

type ImportOptionsProps = {
	table: DetectedTable
	options: ImportOptions
	onChange: (patch: Partial<ImportOptions>) => void
}

const ColumnFields = ({
	table,
	columns,
	onChange,
}: {
	table: DetectedTable
	columns: Columns
	onChange: (columns: Columns) => void
}) => (
	<div className="grid gap-x-6 gap-y-3 sm:grid-cols-2">
		{IMPORT_FIELDS.map((field) => (
			<Field
				key={field}
				label={copy.fields[field]}
				className="grid grid-cols-[8.5rem_minmax(0,1fr)] items-center"
			>
				{(control) => (
					<Select
						{...control}
						aria-label={copy.fields[field]}
						aria-invalid={
							REQUIRED_FIELDS.includes(field) && columns[field] === undefined
						}
						value={columns[field] === undefined ? '' : String(columns[field])}
						onValueChange={(value) => {
							const { [field]: _, ...others } = columns
							onChange(value === '' ? others : { ...others, [field]: Number(value) })
						}}
					>
						<option value="">{copy.notInFile}</option>
						{table.header.map((name, index) => (
							<option key={index} value={String(index)}>
								{`${index + 1}. ${name}`}
							</option>
						))}
					</Select>
				)}
			</Field>
		))}
	</div>
)

export const ImportOptionFields = ({ table, options, onChange }: ImportOptionsProps) => {
	const [open, setOpen] = useState(table.format === 'other')
	return (
		<>
			{table.format !== 'nkedge' && (
				<div className="grid gap-x-6 gap-y-5 sm:grid-cols-2">
					<Field label={copy.zone} hint={copy.zoneHint}>
						{(control) => (
							<Select
								{...control}
								aria-label={copy.zone}
								value={String(options.zone)}
								onValueChange={(value) => onChange({ zone: zoneOf(value) })}
							>
								<option value="local">{copy.local}</option>
								<option value="broker">{copy.broker}</option>
								{ZONES.map((hours) => (
									<option key={hours} value={String(hours * 60)}>
										{zoneName(hours)}
									</option>
								))}
							</Select>
						)}
					</Field>
					{table.format !== 'mt4' && table.format !== 'mt5' && (
						<div className="flex flex-col gap-1.5">
							<span className="text-sm font-medium">{copy.dateOrder}</span>
							<Segmented
								label={copy.dateOrder}
								value={options.dateOrder}
								options={ORDERS}
								onChange={(dateOrder) => onChange({ dateOrder })}
							/>
						</div>
					)}
				</div>
			)}
			<div className="flex flex-col gap-3">
				<button
					type="button"
					aria-expanded={open}
					onClick={() => setOpen(!open)}
					className="flex w-fit items-center gap-1 rounded-sm text-sm text-muted-foreground outline-none hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring"
				>
					<IconChevronRight
						aria-hidden="true"
						className={cn(
							'size-4 transition-transform duration-150',
							open && 'rotate-90',
						)}
					/>
					{copy.columns}
				</button>
				{open && (
					<>
						<p className="text-sm text-muted-foreground">{copy.columnsHint}</p>
						<ColumnFields
							table={table}
							columns={options.columns}
							onChange={(columns) => onChange({ columns })}
						/>
					</>
				)}
			</div>
		</>
	)
}
