import { useState } from 'react'

import { apiErrorCode } from '$api/api-error'
import { useDebounced } from '$/use-debounced'
import { Button } from '@ui/button'
import { Field } from '@ui/field'
import { FormDialog } from '@ui/form-dialog'
import { Input } from '@ui/input'
import { Segmented } from '@ui/segmented'
import { Select } from '@ui/select'

import {
	conditionSchema,
	type Condition,
	type ConditionKind,
	type ScanQuery,
	type View,
	type ViewQuery,
} from '../api/schemas'
import { marketsCopy } from '../copy'
import { conditionOf, draftOf, newDraft, type Choices } from '../engine/condition-fields'
import { useSaveView, useScan } from '../hooks/use-markets'
import { ConditionRow } from './condition-row'

const copy = marketsCopy.form
const MAX_CONDITIONS = 12
const KINDS = conditionSchema.options.map(
	(option) => option.shape.kind.value,
) satisfies ConditionKind[]

const useDraftKeys = (conditions: readonly Condition[]) => {
	const [rows, setRows] = useState(() =>
		conditions.map((condition, key) => ({ key, draft: draftOf(condition) })),
	)
	const [nextKey, setNextKey] = useState(conditions.length)
	return {
		rows,
		add: (kind: ConditionKind, choices: Choices) => {
			setRows([...rows, { key: nextKey, draft: newDraft(kind, choices) }])
			setNextKey(nextKey + 1)
		},
		change: (key: number, draft: ReturnType<typeof draftOf>) =>
			setRows(rows.map((row) => (row.key === key ? { key, draft } : row))),
		remove: (key: number) => setRows(rows.filter((row) => row.key !== key)),
	}
}

export const ViewDialog = ({
	view,
	query,
	choices,
	onSaved,
	onPreview,
	onClose,
}: {
	view: View | undefined
	query: ViewQuery
	choices: Choices
	onSaved: (id: string) => void
	onPreview: (scan: ScanQuery) => void
	onClose: () => void
}) => {
	const [name, setName] = useState(view?.name ?? '')
	const [match, setMatch] = useState(query.match)
	const { rows, add, change, remove } = useDraftKeys(query.conditions)
	const save = useSaveView()

	const parsed = rows.map((row) => conditionOf(row.draft))
	const conditions = parsed.filter((condition) => condition !== undefined)
	const valid = rows.length > 0 && conditions.length === rows.length
	const scan = useDebounced(JSON.stringify({ match, conditions }), 400)
	const answer = useScan(JSON.parse(scan) as ScanQuery, valid)
	const count = valid ? answer.data?.matches.length : undefined
	const code = apiErrorCode(save.error)

	return (
		<FormDialog
			title={view ? copy.edit : copy.create}
			description={copy.description}
			submitLabel={copy.submit}
			pending={save.isPending}
			disabled={!valid || name.trim() === ''}
			disabledReason={
				rows.length === 0 ? copy.empty : valid ? copy.nameMissing : copy.invalid
			}
			error={save.isError ? (copy.errors[code ?? ''] ?? copy.saveFailed) : undefined}
			dirty={
				match !== query.match ||
				JSON.stringify(conditions) !== JSON.stringify(query.conditions)
			}
			extraAction={
				<Button
					type="button"
					size="sm"
					variant="outline"
					disabled={!valid}
					onClick={() => onPreview({ match, conditions })}
				>
					{copy.preview}
				</Button>
			}
			onSubmit={() =>
				save.mutate(
					{
						id: view?.id,
						body: { name: name.trim(), query: { ...query, match, conditions } },
					},
					{ onSuccess: (saved) => onSaved(saved.id) },
				)
			}
			onClose={onClose}
		>
			<Field label={copy.name}>
				{(control) => (
					<Input
						{...control}
						value={name}
						maxLength={60}
						autoComplete="off"
						placeholder={copy.namePlaceholder}
						onChange={(event) => setName(event.target.value)}
					/>
				)}
			</Field>
			<section className="flex flex-col gap-3">
				<div className="flex flex-wrap items-center justify-between gap-2">
					<h3 className="text-sm font-medium">{copy.conditions}</h3>
					{rows.length > 1 && (
						<Segmented
							label={copy.match.label}
							value={match}
							options={[
								{ value: 'all', label: copy.match.all },
								{ value: 'any', label: copy.match.any },
							]}
							onChange={setMatch}
						/>
					)}
				</div>
				{rows.length > 0 && (
					<ul className="flex flex-col gap-2">
						{rows.map(({ key, draft }) => (
							<ConditionRow
								key={key}
								draft={draft}
								choices={choices}
								onChange={(next) => change(key, next)}
								onRemove={() => remove(key)}
							/>
						))}
					</ul>
				)}
				{rows.length < MAX_CONDITIONS && (
					<Select
						aria-label={copy.add}
						placeholder={copy.add}
						value=""
						onValueChange={(kind) => {
							const known = KINDS.find((item) => item === kind)
							if (known) add(known, choices)
						}}
						className="w-full sm:w-64"
					>
						{KINDS.map((kind) => (
							<option key={kind} value={kind}>
								{marketsCopy.kinds[kind]}
							</option>
						))}
					</Select>
				)}
				<p aria-live="polite" className="min-h-5 text-sm text-muted-foreground">
					{count !== undefined && copy.count(count)}
				</p>
			</section>
		</FormDialog>
	)
}
