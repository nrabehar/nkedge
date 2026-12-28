import { useRef, useState } from 'react'

import { Field } from '@ui/field'
import { FormDialog } from '@ui/form-dialog'
import { Input } from '@ui/input'
import { Select } from '@ui/select'
import { Switch } from '@ui/switch'
import { Textarea } from '@ui/textarea'

import {
	ALERT_KINDS,
	PRICE_SIDES,
	type AlertKind,
	type NewAlert,
	type ServerAlert,
} from '../api/alerts-api'
import { notificationsCopy } from '../copy'
import {
	alertOf,
	canPickMarket,
	conditionOf,
	draftErrors,
	draftOf,
	emptyDraft,
	NEEDS_MARKET,
	pickIndicator,
	RANGES,
	withKind,
	type AlertDraft,
	type DraftField,
	type IndicatorChoice,
} from '../engine/alert-draft'
import { placeholdersOf, REPEATS_BY_KIND, suggestedName, usesBars } from '../engine/words'
import { useCreateAlert, useUpdateAlert } from '../hooks/use-alerts'
import { useMarkets } from '../hooks/use-market-choice'
import { notificationsError } from '../hooks/use-notifications-mutation'

import { AmountField, ChoiceField } from './choice-field'
import { ConditionFields } from './condition-fields'
import { MarketField } from './market-field'

const copy = notificationsCopy.form
const kinds = notificationsCopy.kinds
const RESOLUTIONS = ['M1', 'M5', 'M15', 'M30', 'H1', 'H4', 'D1', 'W1']
const TRIGGER_NAMES = {
	once: copy.triggers.once.label,
	perBar: copy.triggers.perBar.label,
	perBarClose: copy.triggers.perBarClose.label,
	always: copy.triggers.always.label,
}

const chip =
	'inline-flex cursor-pointer items-center rounded-md border px-2.5 py-1 text-sm text-muted-foreground transition-colors select-none hover:text-foreground has-checked:border-foreground/60 has-checked:bg-accent has-checked:text-foreground has-focus-visible:ring-2 has-focus-visible:ring-ring'

const errorText = (field: DraftField, code: 'required' | 'number' | 'past'): string => {
	if (code !== 'number') return copy.fieldErrors[code]
	if (field === 'ruleValue') return copy.fieldErrors.anyNumber
	if (field in RANGES) {
		const { min, max } = RANGES[field as keyof typeof RANGES]
		return copy.fieldErrors.range(min, max)
	}
	return copy.fieldErrors.number
}

const KindChoice = ({
	value,
	order,
	onChange,
}: {
	value: AlertKind
	order: readonly AlertKind[]
	onChange: (kind: AlertKind) => void
}) => (
	<fieldset className="flex flex-col gap-2">
		<legend className="mb-2 text-sm font-medium">{copy.kind}</legend>
		<div className="flex flex-wrap gap-1.5">
			{order.map((kind) => (
				<label key={kind} className={chip}>
					<input
						type="radio"
						name="alert-kind"
						value={kind}
						checked={value === kind}
						onChange={() => onChange(kind)}
						className="sr-only"
					/>
					{kinds[kind].label}
				</label>
			))}
		</div>
		<p className="text-xs text-muted-foreground">{kinds[value].hint}</p>
	</fieldset>
)

type AlertFormProps = {
	alert?: ServerAlert | undefined
	initial?: NewAlert | undefined
	indicators?: readonly IndicatorChoice[] | undefined
	onDone: (saved: ServerAlert | null) => void
}

export const AlertForm = ({ alert, initial, indicators, onDone }: AlertFormProps) => {
	const start = alert ?? initial
	const fields = useRef<HTMLDivElement>(null)
	const [draft, setDraft] = useState<AlertDraft>(() => (start ? draftOf(start) : emptyDraft()))
	const [touched, setTouched] = useState<ReadonlySet<DraftField>>(new Set())
	const [submitted, setSubmitted] = useState(false)
	const [opened] = useState(() => Date.now())
	const markets = useMarkets()
	const create = useCreateAlert({ quiet: true })
	const update = useUpdateAlert({ quiet: true, success: notificationsCopy.alerts.saved })
	const saving = alert ? update : create

	const errors = draftErrors(draft, opened)
	const errorOf = (field: DraftField): string | undefined => {
		const code = errors[field]
		return code && (submitted || touched.has(field)) ? errorText(field, code) : undefined
	}
	const change = (patch: Partial<AlertDraft>) => setDraft((current) => ({ ...current, ...patch }))
	const touch = (field: DraftField) => setTouched((current) => new Set(current).add(field))

	const symbol = canPickMarket(draft.kind)
		? (markets.data?.find((market) => market.id === draft.instrumentId)?.symbol ??
			alert?.symbol ??
			undefined)
		: undefined
	const condition = conditionOf(draft)
	const ready = Object.keys(errors).length === 0
	const autoName = condition && ready ? suggestedName(condition, symbol) : kinds[draft.kind].label
	const bars = usesBars(draft.kind, draft.trigger)
	const priced = draft.kind === 'price' || draft.kind === 'move' || draft.kind === 'indicator'

	const submit = () => {
		setSubmitted(true)
		const body = alertOf(draft, autoName)
		if (!ready || !body) {
			requestAnimationFrame(() =>
				fields.current?.querySelector<HTMLElement>('[aria-invalid="true"]')?.focus(),
			)
			return
		}
		if (alert)
			update.mutate({ id: alert.id, patch: body }, { onSuccess: (saved) => onDone(saved) })
		else create.mutate(body, { onSuccess: (saved) => onDone(saved) })
	}

	return (
		<FormDialog
			title={alert ? copy.editTitle : copy.title}
			description={copy.intro}
			submitLabel={alert ? copy.save : copy.submit}
			pendingLabel={copy.saving}
			pending={saving.isPending}
			error={
				saving.isError
					? notificationsError(saving.error)
					: submitted && !ready
						? copy.fixFields(Object.keys(errors).length)
						: undefined
			}
			disabled={draft.kind === 'indicator' && !draft.indicator}
			disabledReason={copy.noIndicators}
			onClose={() => onDone(null)}
			onSubmit={submit}
		>
			<div ref={fields} className="contents">
				{draft.kind !== 'scan' && (draft.kind !== 'indicator' || indicators) && !alert && (
					<KindChoice
						value={draft.kind}
						order={ALERT_KINDS.filter(
							(kind) => kind !== 'scan' && (kind !== 'indicator' || indicators),
						)}
						onChange={(kind) => {
							setDraft((current) => ({
								...withKind(current, kind),
								...(!current.indicator && indicators?.[0]
									? pickIndicator(indicators[0])
									: {}),
							}))
							setSubmitted(false)
						}}
					/>
				)}
				{canPickMarket(draft.kind) && (
					<MarketField
						value={draft.instrumentId}
						required={NEEDS_MARKET.has(draft.kind)}
						error={errorOf('instrumentId')}
						onChange={(instrumentId) => change({ instrumentId })}
					/>
				)}
				<ConditionFields
					draft={draft}
					indicators={indicators}
					errorOf={errorOf}
					onChange={change}
					onTouch={touch}
				/>
				<div className="grid gap-4 sm:grid-cols-2">
					<ChoiceField
						label={copy.repeat}
						hint={copy.triggers[draft.trigger].hint}
						value={draft.trigger}
						names={TRIGGER_NAMES}
						order={REPEATS_BY_KIND[draft.kind]}
						onChange={(trigger) => change({ trigger })}
					/>
					{bars && (
						<Field label={copy.resolution} error={errorOf('resolution')}>
							{(control) => (
								<Select
									{...control}
									value={draft.resolution}
									placeholder={copy.pickResolution}
									onValueChange={(resolution) => change({ resolution })}
								>
									{[
										...new Set([
											...RESOLUTIONS,
											...(draft.resolution ? [draft.resolution] : []),
										]),
									].map((code) => (
										<option key={code} value={code}>
											{code}
										</option>
									))}
								</Select>
							)}
						</Field>
					)}
				</div>
				<div className="flex items-center justify-between gap-4">
					<div className="flex flex-col gap-0.5">
						<span className="text-sm font-medium">{copy.urgent}</span>
						<span className="text-xs text-muted-foreground">{copy.urgentHint}</span>
					</div>
					<Switch
						checked={draft.urgent}
						label={copy.urgent}
						onChange={(urgent) => change({ urgent })}
					/>
				</div>
				<details
					className="group rounded-lg border px-4 py-3"
					open={
						(submitted && Boolean(errors.endsAt || errors.cooldownMinutes)) || undefined
					}
				>
					<summary className="cursor-pointer text-sm font-medium select-none group-open:mb-4">
						{copy.more}
					</summary>
					<div className="flex flex-col gap-4">
						<Field label={copy.name} hint={copy.nameHint}>
							{(control) => (
								<Input
									{...control}
									value={draft.name}
									maxLength={120}
									placeholder={autoName}
									onChange={(event) => change({ name: event.target.value })}
								/>
							)}
						</Field>
						<Field
							label={copy.message}
							hint={
								<span className="flex flex-wrap items-center gap-1.5">
									{copy.messageHint}
									{placeholdersOf(draft.kind).map((word) => (
										<button
											key={word}
											type="button"
											className="cursor-pointer rounded-sm bg-muted px-1.5 py-0.5 font-data text-[11px] outline-none hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring"
											onClick={() =>
												change({
													message: `${draft.message}${draft.message && !draft.message.endsWith(' ') ? ' ' : ''}${word}`,
												})
											}
										>
											{word}
										</button>
									))}
								</span>
							}
						>
							{(control) => (
								<Textarea
									{...control}
									className="min-h-16"
									value={draft.message}
									maxLength={1000}
									onChange={(event) => change({ message: event.target.value })}
								/>
							)}
						</Field>
						<div className="grid gap-4 sm:grid-cols-2">
							{draft.trigger !== 'once' && (
								<AmountField
									label={copy.cooldown}
									hint={copy.cooldownHint}
									unit={copy.units.minutes}
									value={draft.cooldownMinutes}
									error={errorOf('cooldownMinutes')}
									onChange={(cooldownMinutes) => change({ cooldownMinutes })}
									onBlur={() => touch('cooldownMinutes')}
								/>
							)}
							{priced && (
								<ChoiceField
									label={copy.price}
									value={draft.side}
									names={copy.prices}
									order={PRICE_SIDES}
									onChange={(side) => change({ side })}
								/>
							)}
							<ChoiceField
								label={copy.end}
								value={draft.end}
								names={copy.ends}
								order={['never', 'date']}
								onChange={(end) => change({ end })}
							/>
							{draft.end === 'date' && (
								<Field label={copy.endsAt} error={errorOf('endsAt')}>
									{(control) => (
										<Input
											{...control}
											type="datetime-local"
											value={draft.endsAt}
											onChange={(event) =>
												change({ endsAt: event.target.value })
											}
											onBlur={() => touch('endsAt')}
										/>
									)}
								</Field>
							)}
						</div>
					</div>
				</details>
			</div>
		</FormDialog>
	)
}
