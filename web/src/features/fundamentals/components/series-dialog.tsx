import { useState } from 'react'

import { ConfirmButton } from '@ui/confirm-button'
import { Field } from '@ui/field'
import { FormDialog } from '@ui/form-dialog'
import { Input } from '@ui/input'
import { Select } from '@ui/select'
import { Switch } from '@ui/switch'

import {
	fundamentalsApi,
	SERIES_KINDS,
	type MacroSeries,
	type MacroSource,
	type SeriesBody,
} from '../api/fundamentals-api'
import { fundamentalsCopy } from '../copy'
import { useFundamentalsMutation } from '../hooks/use-fundamentals'

const copy = fundamentalsCopy.series
const TEXTS = ['name', 'subject', 'unit'] as const
const HINTS = { name: undefined, subject: copy.subjectHint, unit: copy.unitHint }

type SeriesDialogProps = {
	series?: MacroSeries | undefined
	sources: readonly MacroSource[]
	source: string | undefined
	onClose: () => void
}

export const SeriesDialog = ({ series, sources, source, onClose }: SeriesDialogProps) => {
	const [sourceId, setSourceId] = useState(
		sources.find((item) => item.id === source)?.id ?? sources[0]?.id ?? '',
	)
	const [body, setBody] = useState<SeriesBody>({
		ref: series?.ref ?? '',
		name: series?.name ?? '',
		subject: series?.subject ?? '',
		kind: series?.kind ?? 'other',
		unit: series?.unit ?? '',
	})
	const [enabled, setEnabled] = useState(series?.enabled ?? true)
	const [submitted, setSubmitted] = useState(false)
	const save = useFundamentalsMutation(
		async ({ ref, ...rest }: SeriesBody) => {
			if (series) await fundamentalsApi.updateSeries(series.id, { ...rest, enabled })
			else await fundamentalsApi.addSeries(sourceId, { ref, ...rest })
		},
		series ? copy.saved : copy.added,
	)
	const remove = useFundamentalsMutation(fundamentalsApi.removeSeries, copy.removed)
	const set = (patch: Partial<SeriesBody>) => setBody((current) => ({ ...current, ...patch }))
	const errorOf = (key: 'ref' | (typeof TEXTS)[number]): string | undefined => {
		const value = body[key].trim()
		if (value === '') return copy.required
		if (key === 'subject' && (value.length < 2 || value.length > 12)) return copy.subjectInvalid
		return undefined
	}
	const incomplete = (['ref', ...TEXTS] as const).some((key) => errorOf(key))

	return (
		<FormDialog
			title={series ? copy.editTitle(series.name) : copy.addTitle}
			description={copy.addDescription}
			submitLabel={series ? copy.save : copy.add}
			pending={save.isPending || remove.isPending}
			dirty={enabled !== (series?.enabled ?? true)}
			onClose={onClose}
			onSubmit={() => {
				setSubmitted(true)
				if (incomplete) return
				save.mutate(
					{
						...body,
						ref: body.ref.trim(),
						name: body.name.trim(),
						subject: body.subject.trim().toUpperCase(),
						unit: body.unit.trim(),
					},
					{ onSuccess: onClose },
				)
			}}
		>
			{!series && (
				<>
					<Field label={copy.source}>
						{(control) => (
							<Select {...control} value={sourceId} onValueChange={setSourceId}>
								{sources.map((item) => (
									<option key={item.id} value={item.id}>
										{item.name}
									</option>
								))}
							</Select>
						)}
					</Field>
					<Field
						label={copy.ref}
						hint={copy.refHint}
						error={submitted ? errorOf('ref') : undefined}
					>
						{(control) => (
							<Input
								{...control}
								value={body.ref}
								maxLength={200}
								autoComplete="off"
								spellCheck={false}
								className="font-data"
								onChange={(event) => set({ ref: event.target.value })}
							/>
						)}
					</Field>
				</>
			)}
			{TEXTS.map((key) => (
				<Field
					key={key}
					label={copy[key]}
					hint={HINTS[key]}
					error={submitted ? errorOf(key) : undefined}
				>
					{(control) => (
						<Input
							{...control}
							value={body[key]}
							maxLength={key === 'name' ? 200 : key === 'unit' ? 40 : 12}
							autoComplete="off"
							onChange={(event) => set({ [key]: event.target.value })}
						/>
					)}
				</Field>
			))}
			<Field label={copy.kind}>
				{(control) => (
					<Select {...control} value={body.kind} onValueChange={(kind) => set({ kind })}>
						{SERIES_KINDS.map((kind) => (
							<option key={kind} value={kind}>
								{copy.kinds[kind]}
							</option>
						))}
					</Select>
				)}
			</Field>
			{series && (
				<div className="flex flex-col gap-4 border-t pt-4">
					<div className="flex items-center justify-between gap-3">
						<span className="text-sm font-medium">{copy.enabled}</span>
						<Switch checked={enabled} label={copy.enabled} onChange={setEnabled} />
					</div>
					<ConfirmButton
						label={copy.remove}
						title={copy.removeTitle(series.name)}
						question={copy.removeQuestion}
						onConfirm={() => remove.mutate(series.id, { onSuccess: onClose })}
					/>
				</div>
			)}
		</FormDialog>
	)
}
