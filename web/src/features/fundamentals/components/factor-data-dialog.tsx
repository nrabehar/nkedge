import { useState, type ReactNode } from 'react'

import { Field } from '@ui/field'
import { DetailDialog, FormDialog } from '@ui/form-dialog'
import { PageLoading } from '@ui/page-layout'
import { RowsEditor, type RowColumn } from '@ui/rows-editor'
import { Status } from '@ui/status'
import { Textarea } from '@ui/textarea'

import { fundamentalsApi, type BiasSettings } from '../api/fundamentals-api'
import { fundamentalsCopy } from '../copy'
import {
	factorDataBody,
	factorDataOf,
	invalidRows,
	type RefFactor,
	type RowList,
} from '../engine/factor-data'
import { phrasesOf } from '../engine/phrases'
import { useFundamentalsMutation, useSeriesData, useSources } from '../hooks/use-fundamentals'

const copy = fundamentalsCopy.settings.factorData
const factors = fundamentalsCopy.factors
const NUMBER = { numeric: true, width: '6rem' }

const REF_KINDS: Record<RefFactor, readonly string[]> = {
	rates: ['yield', 'short_rate', 'policy_rate'],
	risk: ['volatility', 'credit_spread'],
	geo: ['uncertainty'],
}

type Option = { value: string; label: string; kind: string }

const Section = ({ title, children }: { title: string; children: ReactNode }) => (
	<details className="group shrink-0 rounded-lg border px-4 py-3">
		<summary className="cursor-pointer text-sm font-medium select-none group-open:mb-4">
			{title}
		</summary>
		<div className="flex flex-col gap-5">{children}</div>
	</details>
)

const SeriesChecks = ({
	options,
	kinds,
	value,
	onChange,
}: {
	options: readonly Option[]
	kinds: readonly string[]
	value: readonly string[]
	onChange: (value: string[]) => void
}) => {
	const [first] = useState(value)
	const known = new Set(options.map((option) => option.value))
	const shown = [
		...options.filter((option) => kinds.includes(option.kind) || first.includes(option.value)),
		...first
			.filter((ref) => !known.has(ref))
			.map((ref) => ({ value: ref, label: copy.missing(ref) })),
	]
	return (
		<fieldset className="flex flex-col gap-2">
			<legend className="pb-1 text-sm font-medium">{copy.series}</legend>
			{shown.map((option) => (
				<label
					key={option.value}
					className="flex cursor-pointer items-center gap-2.5 text-sm"
				>
					<input
						type="checkbox"
						className="size-4 shrink-0 accent-foreground"
						checked={value.includes(option.value)}
						onChange={(event) =>
							onChange(
								event.target.checked
									? [...value, option.value]
									: value.filter((ref) => ref !== option.value),
							)
						}
					/>
					{option.label}
				</label>
			))}
		</fieldset>
	)
}

type FactorDataDialogProps = { settings: BiasSettings; onClose: () => void }

const FactorDataForm = ({
	settings,
	options,
	onClose,
}: FactorDataDialogProps & { options: readonly Option[] }) => {
	const [draft, setDraft] = useState(() => factorDataOf(settings))
	const save = useFundamentalsMutation(fundamentalsApi.saveBiasSettings, copy.saved)
	const refOptions = [
		...options,
		...[
			...draft.rows.maps.map((row) => row.ref ?? ''),
			...draft.rows.riskCurves.flatMap((row) => [row.front ?? '', row.back ?? '']),
		]
			.filter((ref, index, all) => all.indexOf(ref) === index)
			.filter((ref) => ref !== '' && !options.some((option) => option.value === ref))
			.map((ref) => ({ value: ref, label: copy.missing(ref) })),
	]
	const badWords = phrasesOf(draft.inverse).some((word) => word.length < 2 || word.length > 60)
	const body = badWords ? undefined : factorDataBody(settings, draft)

	const refs = (factor: RefFactor) => (
		<SeriesChecks
			options={options}
			kinds={REF_KINDS[factor]}
			value={draft.refs[factor]}
			onChange={(value) =>
				setDraft((current) => ({ ...current, refs: { ...current.refs, [factor]: value } }))
			}
		/>
	)
	const list = (
		name: RowList,
		columns: readonly RowColumn[],
		words: { label: string; hint?: string; add?: string },
	) => {
		const invalid = invalidRows(name, draft.rows[name])
		return (
			<RowsEditor
				label={words.label}
				columns={columns}
				rows={draft.rows[name]}
				invalid={invalid}
				error={invalid.size > 0 ? copy.errors[name] : undefined}
				{...(words.hint ? { hint: words.hint } : {})}
				{...(words.add ? { addLabel: words.add } : {})}
				onChange={(rows) =>
					setDraft((current) => ({ ...current, rows: { ...current.rows, [name]: rows } }))
				}
			/>
		)
	}
	const havens = [
		{ key: 'key', label: copy.asset },
		{ key: 'weight', label: copy.weight, ...NUMBER },
	]

	return (
		<FormDialog
			title={copy.title}
			description={copy.description}
			submitLabel={copy.save}
			size="lg"
			pending={save.isPending}
			disabled={!body}
			dirty={JSON.stringify(draft) !== JSON.stringify(factorDataOf(settings))}
			error={body ? undefined : copy.invalid}
			onClose={onClose}
			onSubmit={() => {
				if (body) save.mutate(body, { onSuccess: onClose })
			}}
		>
			<Section title={copy.symbols.label}>
				{list(
					'aliases',
					[
						{ key: 'symbol', label: copy.symbol },
						{ key: 'base', label: copy.base },
						{ key: 'quote', label: copy.quote },
					],
					copy.symbols,
				)}
			</Section>
			<Section title={factors.surprise}>
				{list(
					'importance',
					[
						{
							key: 'key',
							label: copy.impact,
							options: copy.impacts.map((label, value) => ({
								value: String(value),
								label,
							})),
						},
						{ key: 'weight', label: copy.weight, ...NUMBER },
					],
					copy.importance,
				)}
				<Field
					label={copy.inverse}
					hint={copy.inverseHint}
					error={badWords ? copy.inverseError : undefined}
				>
					{(control) => (
						<Textarea
							{...control}
							value={draft.inverse}
							onChange={(event) =>
								setDraft((current) => ({ ...current, inverse: event.target.value }))
							}
						/>
					)}
				</Field>
			</Section>
			<Section title={factors.rates}>{refs('rates')}</Section>
			<Section title={factors.risk}>
				{refs('risk')}
				{list('riskHavens', havens, copy.havens)}
				{list(
					'riskCurves',
					[
						{ key: 'front', label: copy.front, options: refOptions },
						{ key: 'back', label: copy.back, options: refOptions },
					],
					copy.curves,
				)}
			</Section>
			<Section title={factors.geo}>
				{refs('geo')}
				{list('geoHavens', havens, copy.havens)}
			</Section>
			<Section title={factors.anticipation}>
				{list(
					'maps',
					[
						{ key: 'pattern', label: copy.pattern },
						{ key: 'ref', label: copy.estimate, options: refOptions },
						{ key: 'scale', label: copy.scale, ...NUMBER },
						{ key: 'sign', label: copy.sign, options: copy.signs, width: '9rem' },
					],
					copy.maps,
				)}
			</Section>
			<Section title={factors.tone}>
				{list(
					'kinds',
					[
						{ key: 'key', label: copy.document, options: copy.documents },
						{ key: 'weight', label: copy.weight, ...NUMBER },
					],
					copy.kinds,
				)}
			</Section>
		</FormDialog>
	)
}

export const FactorDataDialog = (props: FactorDataDialogProps) => {
	const series = useSeriesData(undefined)
	const sources = useSources()
	if (!series.data || !sources.data)
		return (
			<DetailDialog title={copy.title} onClose={props.onClose}>
				{series.isError || sources.isError ? (
					<Status level="critical">{fundamentalsCopy.genericError}</Status>
				) : (
					<PageLoading />
				)}
			</DetailDialog>
		)
	const connectors = new Map(sources.data.map((source) => [source.id, source.connector]))
	const options = series.data.map((item) => ({
		value: `${connectors.get(item.sourceId) ?? ''}:${item.ref}`,
		label: item.name,
		kind: item.kind,
	}))
	return <FactorDataForm {...props} options={options} />
}
