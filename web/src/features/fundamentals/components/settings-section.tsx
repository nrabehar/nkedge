import { Link } from '@tanstack/react-router'
import { useState, type ReactNode } from 'react'

import { cn } from '$/cn'
import { useAiProviders } from '#/ai'
import { useCan } from '#/auth'
import { Button } from '@ui/button'
import { Field } from '@ui/field'
import { Input } from '@ui/input'
import { PageLoading, PageSection } from '@ui/page-layout'
import { Segmented } from '@ui/segmented'
import { Switch } from '@ui/switch'

import { FACTORS, fundamentalsApi, type BiasSettings } from '../api/fundamentals-api'
import { fundamentalsCopy } from '../copy'
import {
	changedCount,
	draftOf,
	invalidFields,
	MINUTES_LIMIT,
	settingsBody,
	WEIGHT_LIMIT,
	type DraftField,
	type Limit,
	type SettingsDraft,
} from '../engine/settings-draft'
import { FactorDataDialog } from './factor-data-dialog'
import { ToneDialog } from './tone-dialog'
import { TuningDialog } from './tuning-dialog'
import { useBiasSettings, useFundamentalsMutation } from '../hooks/use-fundamentals'

const copy = fundamentalsCopy.settings
const IMPORTANCE_LEVELS = ['1', '2', '3'] as const
type ImportanceLevel = (typeof IMPORTANCE_LEVELS)[number]

const isLevel = (value: string): value is ImportanceLevel =>
	IMPORTANCE_LEVELS.some((level) => level === value)

type NumberFieldProps = {
	label: string
	value: string
	limit: Limit
	unit?: string
	invalid: boolean
	onChange: (value: string) => void
	onBlur: () => void
}

const NumberField = ({
	label,
	value,
	limit,
	unit,
	invalid,
	onChange,
	onBlur,
}: NumberFieldProps) => (
	<Field
		label={label}
		className="py-2"
		error={invalid ? copy.range(limit.min, limit.max, limit.whole) : undefined}
	>
		{(control) => (
			<span className="flex items-center gap-2">
				<Input
					{...control}
					type="number"
					inputMode={limit.whole ? 'numeric' : 'decimal'}
					min={limit.min}
					max={limit.max}
					step={limit.whole ? 1 : 0.1}
					value={value}
					className="w-24 text-right font-data"
					onChange={(event) => onChange(event.target.value)}
					onBlur={onBlur}
				/>
				{unit && <span className="text-xs text-muted-foreground">{unit}</span>}
			</span>
		)}
	</Field>
)

const ToggleField = ({
	label,
	hint,
	checked,
	onChange,
	children,
}: {
	label: string
	hint: string
	checked: boolean
	onChange: (checked: boolean) => void
	children?: ReactNode
}) => (
	<div className="flex flex-col gap-1 py-3">
		<div className="flex items-center justify-between gap-3">
			<span className="text-sm font-medium">{label}</span>
			<Switch checked={checked} label={label} onChange={onChange} />
		</div>
		<p className="text-xs leading-relaxed text-muted-foreground">{hint}</p>
		{children}
	</div>
)

const AiHint = () => {
	const canManage = useCan('manage_ai')
	const providers = useAiProviders()
	const ready = providers.data?.some((provider) => provider.enabled) ?? true
	if (!canManage || ready) return null
	return (
		<p className="text-xs text-warning">
			{copy.aiNoProvider}{' '}
			<Link to="/admin/ai" className="underline underline-offset-2 hover:text-foreground">
				{copy.manageAi}
			</Link>
		</p>
	)
}

const SettingsForm = ({ saved }: { saved: BiasSettings }) => {
	const initial = draftOf(saved)
	const [draft, setDraft] = useState<SettingsDraft>(initial)
	const [touched, setTouched] = useState<ReadonlySet<DraftField>>(new Set())
	const [submitted, setSubmitted] = useState(false)
	const save = useFundamentalsMutation(fundamentalsApi.saveBiasSettings, copy.saved)

	const change = (patch: Partial<SettingsDraft>) =>
		setDraft((current) => ({ ...current, ...patch }))
	const touch = (field: DraftField) => setTouched((current) => new Set(current).add(field))
	const invalid = new Set(invalidFields(draft))
	const shows = (field: DraftField) => invalid.has(field) && (submitted || touched.has(field))
	const changes = changedCount(initial, draft)
	const body = settingsBody(saved, draft)

	return (
		<form
			noValidate
			className="flex flex-col gap-4"
			onSubmit={(event) => {
				event.preventDefault()
				setSubmitted(true)
				if (!body) {
					event.currentTarget.querySelector<HTMLElement>('[aria-invalid="true"]')?.focus()
					return
				}
				save.mutate(body)
			}}
		>
			<div className="grid gap-px overflow-hidden rounded-lg border bg-border lg:grid-cols-2">
				<fieldset className="flex flex-col bg-background p-4">
					<legend className="contents">
						<span className="text-sm font-semibold">{copy.weights}</span>
					</legend>
					<p className="mb-2 text-xs text-muted-foreground">{copy.weightsHint}</p>
					<div className="grid grid-cols-2 gap-x-4">
						{FACTORS.map((factor) => (
							<NumberField
								key={factor}
								label={fundamentalsCopy.factors[factor]}
								value={draft.weights[factor] ?? ''}
								limit={WEIGHT_LIMIT}
								invalid={shows(factor)}
								onChange={(value) =>
									change({ weights: { ...draft.weights, [factor]: value } })
								}
								onBlur={() => touch(factor)}
							/>
						))}
					</div>
				</fieldset>
				<fieldset className="flex flex-col bg-background p-4">
					<legend className="contents">
						<span className="text-sm font-semibold">{copy.blackout}</span>
					</legend>
					<p className="mb-3 text-xs text-muted-foreground">{copy.blackoutHint}</p>
					<div className="flex flex-col gap-1.5">
						<span className="text-sm font-medium">{copy.importance}</span>
						<Segmented<ImportanceLevel>
							label={copy.importance}
							className="max-w-md"
							value={isLevel(draft.minImportance) ? draft.minImportance : '3'}
							options={IMPORTANCE_LEVELS.map((value) => ({
								value,
								label: copy.importances[value],
							}))}
							onChange={(minImportance) => change({ minImportance })}
						/>
					</div>
					<div className="grid grid-cols-2 gap-x-4">
						<NumberField
							label={copy.before}
							value={draft.beforeMinutes}
							limit={MINUTES_LIMIT}
							unit={copy.minutes}
							invalid={shows('beforeMinutes')}
							onChange={(beforeMinutes) => change({ beforeMinutes })}
							onBlur={() => touch('beforeMinutes')}
						/>
						<NumberField
							label={copy.after}
							value={draft.afterMinutes}
							limit={MINUTES_LIMIT}
							unit={copy.minutes}
							invalid={shows('afterMinutes')}
							onChange={(afterMinutes) => change({ afterMinutes })}
							onBlur={() => touch('afterMinutes')}
						/>
					</div>
					<div className="mt-2 divide-y border-t">
						<ToggleField
							label={copy.enforce}
							hint={copy.enforceHint}
							checked={draft.enforce}
							onChange={(enforce) => change({ enforce })}
						/>
						<ToggleField
							label={copy.aiTone}
							hint={copy.aiToneHint}
							checked={draft.useAi}
							onChange={(useAi) => change({ useAi })}
						>
							{draft.useAi && <AiHint />}
						</ToggleField>
					</div>
				</fieldset>
			</div>
			<div
				className={cn(
					'sticky bottom-3 z-10 flex flex-wrap items-center gap-3 self-start rounded-lg border bg-popover px-3 py-2 shadow-lg transition-[opacity,translate] duration-200',
					changes === 0 && 'pointer-events-none translate-y-2 opacity-0',
				)}
				aria-hidden={changes === 0}
			>
				<output className="text-sm" aria-live="polite">
					{submitted && !body ? (
						<span className="text-destructive">{copy.invalid}</span>
					) : (
						copy.unsaved(changes)
					)}
				</output>
				<Button type="submit" size="sm" disabled={save.isPending || changes === 0}>
					{save.isPending ? copy.saving : copy.save}
				</Button>
				<Button
					type="button"
					size="sm"
					variant="ghost"
					disabled={save.isPending || changes === 0}
					onClick={() => {
						setDraft(initial)
						setTouched(new Set())
						setSubmitted(false)
					}}
				>
					{copy.reset}
				</Button>
			</div>
		</form>
	)
}

export const SettingsSection = () => {
	const settings = useBiasSettings()
	const [reading, setReading] = useState(false)
	const [tuning, setTuning] = useState(false)
	const [choosing, setChoosing] = useState(false)
	return (
		<PageSection
			title={copy.title}
			actions={
				settings.data && (
					<>
						<Button size="sm" variant="outline" onClick={() => setChoosing(true)}>
							{copy.factorData.open}
						</Button>
						<Button size="sm" variant="outline" onClick={() => setTuning(true)}>
							{copy.tuning.open}
						</Button>
						<Button size="sm" variant="outline" onClick={() => setReading(true)}>
							{copy.toneDialog.open}
						</Button>
					</>
				)
			}
		>
			{choosing && settings.data && (
				<FactorDataDialog settings={settings.data} onClose={() => setChoosing(false)} />
			)}
			{tuning && settings.data && (
				<TuningDialog settings={settings.data} onClose={() => setTuning(false)} />
			)}
			{reading && settings.data && (
				<ToneDialog tone={settings.data.tone} onClose={() => setReading(false)} />
			)}
			{settings.isPending && <PageLoading />}
			{settings.data && (
				<SettingsForm key={JSON.stringify(settings.data)} saved={settings.data} />
			)}
		</PageSection>
	)
}
