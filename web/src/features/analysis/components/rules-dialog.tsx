import { useState } from 'react'

import { numberOf, type NumberField } from '$/number-draft'
import { useCan } from '#/auth'
import { Button } from '@ui/button'
import { FormDialog } from '@ui/form-dialog'
import { NumberFields } from '@ui/number-fields'
import { Switch } from '@ui/switch'
import { RowsEditor, type Row } from '@ui/rows-editor'

import type { AnalysisSettings } from '../api/analysis-api'
import { analysisCopy } from '../copy'
import { frameName } from '../engine/words'
import { useAnalysisSettings, useSaveAnalysisSettings } from '../hooks/use-analysis'

const copy = analysisCopy.settings
const FRAMES = ['M1', 'M5', 'M15', 'M30', 'H1', 'H4', 'D1', 'W1']

const WEIGHTS = [
	{ key: 'trend', min: 0, max: 5, step: 0.1 },
	{ key: 'momentum', min: 0, max: 5, step: 0.1 },
	{ key: 'structure', min: 0, max: 5, step: 0.1 },
	{ key: 'stretch', min: 0, max: 5, step: 0.1 },
] as const
const DECISION = [
	{ key: 'leanAt', min: 0.05, max: 0.9, step: 0.05 },
	{ key: 'strongAt', min: 0.1, max: 1, step: 0.05 },
	{ key: 'minBias', min: 0, max: 1, step: 0.05 },
] as const
const TEST = [
	{ key: 'horizonBars', min: 1, max: 500 },
	{ key: 'testDays', min: 60, max: 1095 },
	{ key: 'minCases', min: 30, max: 100_000 },
	{ key: 'minTStat', min: 0, max: 10, step: 0.1 },
	{ key: 'periods', min: 2, max: 12 },
	{ key: 'minGoodPeriods', min: 1, max: 12 },
	{ key: 'retestHours', min: 1, max: 168 },
] as const

const SEARCH = [
	{ key: 'searchDays', min: 180, max: 1095 },
	{ key: 'unseenPercent', min: 15, max: 50 },
	{ key: 'minUnseenCases', min: 20, max: 10_000 },
	{ key: 'everyHours', min: 6, max: 720 },
] as const

type Key = (typeof WEIGHTS | typeof DECISION | typeof TEST | typeof SEARCH)[number]['key']
const FIELDS: readonly NumberField<Key>[] = [...WEIGHTS, ...DECISION, ...TEST, ...SEARCH]

const valuesOf = (saved: AnalysisSettings): Record<Key, number> => ({
	...saved.weights,
	...saved,
	...saved.search,
	searchDays: saved.search.days,
})

const badFrames = (rows: readonly Row[]): ReadonlySet<number> => {
	const seen = new Set<string>()
	const bad = new Set<number>()
	for (const [index, row] of rows.entries()) {
		const weight = Number(row.weight)
		const code = row.resolution ?? ''
		if (!(weight >= 0.1 && weight <= 10) || seen.has(code)) bad.add(index)
		seen.add(code)
	}
	return bad
}

const RulesForm = ({ saved, onClose }: { saved: AnalysisSettings; onClose: () => void }) => {
	const [draft, setDraft] = useState<Record<string, string>>(() =>
		Object.fromEntries(FIELDS.map(({ key }) => [key, String(valuesOf(saved)[key])])),
	)
	const [searching, setSearching] = useState(saved.search.enabled)
	const [frames, setFrames] = useState<Row[]>(() =>
		saved.frames.map((frame) => ({
			resolution: frame.resolution,
			weight: String(frame.weight),
		})),
	)
	const save = useSaveAnalysisSettings()
	const value = (key: Key): number => Number(draft[key])
	const invalid = badFrames(frames)
	const outside = FIELDS.some((field) => numberOf(field, draft[field.key] ?? '') === undefined)
	const conflict =
		value('leanAt') >= value('strongAt') ||
		value('minGoodPeriods') > value('periods') ||
		WEIGHTS.every(({ key }) => value(key) === 0)
	const blocked =
		outside || conflict || invalid.size > 0 || frames.length === 0 || frames.length > 6
	const codes = [...new Set([...FRAMES, ...saved.frames.map((frame) => frame.resolution)])]
	const group = (fields: readonly NumberField<Key>[]) => (
		<NumberFields
			fields={fields}
			draft={draft}
			words={copy.numbers}
			onChange={(key, text) => setDraft((current) => ({ ...current, [key]: text }))}
		/>
	)

	return (
		<FormDialog
			title={copy.title}
			description={copy.description}
			submitLabel={copy.save}
			pending={save.isPending}
			disabled={blocked}
			error={!outside && conflict ? copy.conflict : undefined}
			dirty={searching !== saved.search.enabled}
			onClose={onClose}
			onSubmit={() =>
				save.mutate(
					{
						frames: frames.map((row) => ({
							resolution: row.resolution ?? '',
							weight: Number(row.weight),
						})),
						weights: {
							trend: value('trend'),
							momentum: value('momentum'),
							structure: value('structure'),
							stretch: value('stretch'),
						},
						...Object.fromEntries(
							[...DECISION, ...TEST].map(({ key }) => [key, value(key)]),
						),
						search: {
							enabled: searching,
							days: value('searchDays'),
							unseenPercent: value('unseenPercent'),
							minUnseenCases: value('minUnseenCases'),
							everyHours: value('everyHours'),
						},
					},
					{ onSuccess: onClose },
				)
			}
		>
			<RowsEditor
				label={copy.frames.label}
				hint={copy.frames.hint}
				columns={[
					{
						key: 'resolution',
						label: copy.frames.frame,
						options: codes.map((code) => ({ value: code, label: frameName(code) })),
					},
					{ key: 'weight', label: copy.frames.weight, numeric: true, width: '6rem' },
				]}
				rows={frames}
				invalid={invalid}
				error={invalid.size > 0 ? copy.frames.error : undefined}
				addLabel={copy.frames.add}
				onChange={setFrames}
			/>
			{(
				[
					[copy.weights, WEIGHTS],
					[copy.decision, DECISION],
					[copy.test, TEST],
					[copy.search, SEARCH],
				] as const
			).map(([title, fields]) => (
				<fieldset key={title} className="flex flex-col gap-4 border-t pt-5">
					<legend className="sr-only">{title}</legend>
					<p aria-hidden="true" className="text-sm font-semibold">
						{title}
					</p>
					{fields === SEARCH && (
						<div className="flex items-center justify-between gap-3">
							<span className="text-sm font-medium">{copy.searchOn}</span>
							<Switch
								checked={searching}
								label={copy.searchOn}
								onChange={setSearching}
							/>
						</div>
					)}
					{group(fields)}
				</fieldset>
			))}
		</FormDialog>
	)
}

export const AnalysisRulesButton = () => {
	const canManage = useCan('manage_signals')
	const settings = useAnalysisSettings()
	const [open, setOpen] = useState(false)
	if (!canManage || !settings.data) return null
	return (
		<>
			<Button size="sm" variant="outline" onClick={() => setOpen(true)}>
				{copy.open}
			</Button>
			{open && <RulesForm saved={settings.data} onClose={() => setOpen(false)} />}
		</>
	)
}
