import { IconPlus, IconX } from '@tabler/icons-react'
import { useId } from 'react'

import { cn } from '$/cn'
import { Button } from '@ui/button'
import { Input } from '@ui/input'
import { Select } from '@ui/select'

import { commonCopy } from '@/shared/copy'

export type Row = Readonly<Record<string, string>>

export type RowColumn = {
	key: string
	label: string
	options?: readonly { value: string; label: string }[]
	numeric?: boolean
	width?: string
}

type RowsEditorProps = {
	label: string
	hint?: string
	columns: readonly RowColumn[]
	rows: readonly Row[]
	invalid?: ReadonlySet<number>
	error?: string | undefined
	addLabel?: string
	onChange: (rows: Row[]) => void
}

export const RowsEditor = ({
	label,
	hint,
	columns,
	rows,
	invalid,
	error,
	addLabel,
	onChange,
}: RowsEditorProps) => {
	const id = useId()
	const stacks = columns.length > 2
	const template = [
		...columns.map((column) => column.width ?? 'minmax(0,1fr)'),
		...(addLabel ? ['2rem'] : []),
	].join(' ')
	const set = (index: number, key: string, value: string) =>
		onChange(rows.map((row, at) => (at === index ? { ...row, [key]: value } : row)))

	return (
		<fieldset className="flex min-w-0 flex-col gap-2" aria-describedby={hint ? id : undefined}>
			<legend className="pb-1 text-sm font-medium">{label}</legend>
			{hint && (
				<p id={id} className="text-xs leading-relaxed text-muted-foreground">
					{hint}
				</p>
			)}
			{rows.length > 0 && (
				<div
					aria-hidden="true"
					className={cn(
						'grid gap-2 text-xs text-muted-foreground',
						stacks && 'max-sm:hidden',
					)}
					style={{ gridTemplateColumns: template }}
				>
					{columns.map((column) => (
						<span key={column.key}>{column.label}</span>
					))}
				</div>
			)}
			{rows.map((row, index) => (
				<div
					key={index}
					className={cn(
						'grid items-center gap-2',
						stacks && 'max-sm:grid-cols-1! max-sm:rounded-lg max-sm:border max-sm:p-3',
					)}
					style={{ gridTemplateColumns: template }}
				>
					{columns.map((column) => {
						const name = `${column.label}, ${commonCopy.row(index + 1)}`
						const value = row[column.key] ?? ''
						const control = column.options ? (
							<Select
								className="w-full"
								aria-label={name}
								value={value}
								onValueChange={(next) => set(index, column.key, next)}
							>
								{column.options.map((option) => (
									<option key={option.value} value={option.value}>
										{option.label}
									</option>
								))}
							</Select>
						) : (
							<Input
								aria-label={name}
								aria-invalid={invalid?.has(index) ?? false}
								inputMode={column.numeric ? 'decimal' : undefined}
								autoComplete="off"
								spellCheck={false}
								value={value}
								className={column.numeric ? 'text-right font-data' : undefined}
								onChange={(event) => set(index, column.key, event.target.value)}
							/>
						)
						return (
							<div key={column.key} className="flex min-w-0 flex-col gap-1">
								{stacks && (
									<span
										aria-hidden="true"
										className="text-xs text-muted-foreground sm:hidden"
									>
										{column.label}
									</span>
								)}
								{control}
							</div>
						)
					})}
					{addLabel && (
						<Button
							type="button"
							variant="ghost"
							size="icon-sm"
							aria-label={`${commonCopy.removeRow}, ${commonCopy.row(index + 1)}`}
							onClick={() => onChange(rows.filter((_, at) => at !== index))}
						>
							<IconX />
						</Button>
					)}
				</div>
			))}
			{error && (
				<p role="alert" className="text-xs text-destructive">
					{error}
				</p>
			)}
			{addLabel && (
				<Button
					type="button"
					variant="outline"
					size="sm"
					className="self-start"
					onClick={() =>
						onChange([
							...rows,
							Object.fromEntries(
								columns.map((column) => [
									column.key,
									column.options?.[0]?.value ?? '',
								]),
							),
						])
					}
				>
					<IconPlus aria-hidden="true" />
					{addLabel}
				</Button>
			)}
		</fieldset>
	)
}
