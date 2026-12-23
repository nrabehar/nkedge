import { useId, useState } from 'react'

import { Input } from '@ui/input'
import { Select } from '@ui/select'

import { RgbaInput } from './rgba-input'

export const Section = ({ title, children }: { title: string; children: React.ReactNode }) => (
	<section className="flex flex-col gap-3">
		<h3 className="text-xs font-medium tracking-wide text-muted-foreground uppercase">
			{title}
		</h3>
		{children}
	</section>
)

export const Toggle = ({
	label,
	hint,
	checked,
	onChange,
}: {
	label: string
	hint?: string
	checked: boolean
	onChange: (checked: boolean) => void
}) => (
	<label className="flex cursor-pointer items-start gap-2 text-sm">
		<input
			type="checkbox"
			checked={checked}
			onChange={(event) => onChange(event.target.checked)}
			className="mt-0.5 size-4 cursor-pointer accent-(--ring)"
		/>
		<span>
			{label}
			{hint && <span className="block text-xs text-muted-foreground">{hint}</span>}
		</span>
	</label>
)

const Row = ({
	label,
	htmlFor,
	children,
}: {
	label: string
	htmlFor?: string
	children: React.ReactNode
}) => (
	<div className="grid grid-cols-[10rem_minmax(0,16rem)] items-center gap-3 text-sm">
		<label htmlFor={htmlFor}>{label}</label>
		{children}
	</div>
)

export const Choice = <Value extends string>({
	label,
	value,
	options,
	labelOf,
	onChange,
}: {
	label: string
	value: Value
	options: readonly Value[]
	labelOf: (option: Value) => string
	onChange: (value: Value) => void
}) => {
	const id = useId()
	return (
		<Row label={label} htmlFor={id}>
			<Select
				id={id}
				value={value}
				onValueChange={(raw) => {
					const next = options.find((option) => option === raw)
					if (next !== undefined) onChange(next)
				}}
			>
				{options.map((option) => (
					<option key={option} value={option}>
						{labelOf(option)}
					</option>
				))}
			</Select>
		</Row>
	)
}

export const Amount = ({
	label,
	value,
	min,
	max,
	suffix,
	onChange,
}: {
	label: string
	value: number
	min: number
	max: number
	suffix?: string
	onChange: (value: number) => void
}) => {
	const id = useId()
	const [draft, setDraft] = useState<string>()

	const commit = () => {
		const parsed = Number(draft)
		setDraft(undefined)
		if (draft === undefined || draft.trim() === '' || !Number.isFinite(parsed)) return
		const next = Math.min(Math.max(parsed, min), max)
		if (next !== value) onChange(next)
	}

	return (
		<Row label={label} htmlFor={id}>
			<span className="flex items-center gap-2">
				<Input
					id={id}
					type="number"
					min={min}
					max={max}
					value={draft ?? String(value)}
					onChange={(event) => setDraft(event.target.value)}
					onBlur={commit}
					onKeyDown={(event) => {
						if (event.key === 'Enter') commit()
					}}
					className="w-24"
				/>
				{suffix && <span className="text-muted-foreground">{suffix}</span>}
			</span>
		</Row>
	)
}

export const Slider = ({
	label,
	value,
	onChange,
	disabled,
}: {
	label: string
	value: number
	onChange: (value: number) => void
	disabled: boolean
}) => (
	<input
		type="range"
		aria-label={label}
		min={0}
		max={100}
		value={value}
		disabled={disabled}
		onChange={(event) => onChange(Number(event.target.value))}
		className="w-32 cursor-pointer accent-(--ring) disabled:cursor-default disabled:opacity-50"
	/>
)

export const Paint = ({
	label,
	value,
	onChange,
}: {
	label: string
	value: number
	onChange: (value: number) => void
}) => {
	const id = useId()
	return (
		<Row label={label} htmlFor={id}>
			<RgbaInput id={id} label={label} value={value} onChange={onChange} />
		</Row>
	)
}

export const Palette = ({
	label,
	values,
	itemLabel,
	onChange,
}: {
	label: string
	values: readonly number[]
	itemLabel: (index: number) => string
	onChange: (values: number[]) => void
}) => (
	<fieldset className="m-0 grid grid-cols-[10rem_minmax(0,16rem)] items-start gap-3 border-0 p-0 text-sm">
		<legend className="float-left w-40">{label}</legend>
		<span className="flex flex-wrap gap-2">
			{values.map((value, index) => (
				<RgbaInput
					key={index}
					compact
					label={itemLabel(index)}
					value={value}
					onChange={(next) =>
						onChange(values.map((item, at) => (at === index ? next : item)))
					}
				/>
			))}
		</span>
	</fieldset>
)
