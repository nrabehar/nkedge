import { Field } from '@ui/field'
import { Input } from '@ui/input'
import { Select } from '@ui/select'

import { PRICE_DIRECTIONS } from '../api/alerts-api'
import type { ConditionOf } from '../api/alerts-api'
import { notificationsCopy } from '../copy'
import { conditionOf, pickIndicator } from '../engine/alert-draft'
import type { AlertDraft, DraftField, IndicatorChoice } from '../engine/alert-draft'
import { firstRule, RULE_DIRECTIONS } from '../engine/line-rule'
import type { LineRule, LineSet } from '../engine/line-rule'
import { priceText } from '../engine/price-text'
import { conditionText } from '../engine/words'
import { useAlertOptions } from '../hooks/use-alerts'
import { useLastPrice } from '../hooks/use-market-choice'

import { AmountField, ChoiceField } from './choice-field'

const copy = notificationsCopy.form
const EITHER = ['either', 'up', 'down'] as const
const LIST_CHANGES = ['joins', 'leaves', 'both'] as const
const EVENTS = ['both', 'new', 'closed'] as const
const SIDES = ['any', 'long', 'short'] as const
const IMPORTANCES = ['3', '2', '1'] as const
const IMPORTANCE_NAMES = {
	'3': copy.importances[3] ?? '',
	'2': copy.importances[2] ?? '',
	'1': copy.importances[1] ?? '',
}

type FieldsProps = {
	draft: AlertDraft
	indicators?: readonly IndicatorChoice[] | undefined
	errorOf: (field: DraftField) => string | undefined
	onChange: (patch: Partial<AlertDraft>) => void
	onTouch: (field: DraftField) => void
}

const pair = 'grid gap-4 sm:grid-cols-2'
const small =
	'cursor-pointer rounded-sm underline underline-offset-2 outline-none hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring'

const PriceFields = ({ draft, errorOf, onChange, onTouch }: FieldsProps) => {
	const last = useLastPrice(draft.instrumentId)
	return (
		<div className={pair}>
			<ChoiceField
				label={copy.direction}
				value={draft.priceDirection}
				names={copy.directions}
				order={PRICE_DIRECTIONS}
				onChange={(priceDirection) => onChange({ priceDirection })}
			/>
			<Field
				label={copy.level}
				error={errorOf('level')}
				hint={
					last.data !== undefined && (
						<span className="inline-flex gap-2">
							<span className="font-data tabular-nums">
								{copy.priceNow(priceText(last.data))}
							</span>
							<button
								type="button"
								className={small}
								onClick={() => onChange({ level: priceText(last.data ?? 0) })}
							>
								{copy.useNow}
							</button>
						</span>
					)
				}
			>
				{(control) => (
					<Input
						{...control}
						inputMode="decimal"
						autoComplete="off"
						value={draft.level}
						className="font-data"
						onChange={(event) =>
							onChange({ level: event.target.value.replace(',', '.') })
						}
						onBlur={() => onTouch('level')}
					/>
				)}
			</Field>
		</div>
	)
}

const MoveFields = ({ draft, errorOf, onChange, onTouch }: FieldsProps) => (
	<div className="grid gap-4 sm:grid-cols-3">
		<ChoiceField
			label={copy.moveDirection}
			value={draft.moveDirection}
			names={copy.moveDirections}
			order={EITHER}
			onChange={(moveDirection) => onChange({ moveDirection })}
		/>
		<AmountField
			label={copy.percent}
			unit={copy.units.percent}
			value={draft.percent}
			error={errorOf('percent')}
			onChange={(percent) => onChange({ percent: percent.replace(',', '.') })}
			onBlur={() => onTouch('percent')}
		/>
		<AmountField
			label={copy.within}
			unit={copy.units.minutes}
			value={draft.moveMinutes}
			error={errorOf('moveMinutes')}
			onChange={(moveMinutes) => onChange({ moveMinutes })}
			onBlur={() => onTouch('moveMinutes')}
		/>
	</div>
)

const SubjectChoice = ({ draft, onChange }: Pick<FieldsProps, 'draft' | 'onChange'>) => {
	const options = useAlertOptions()
	const subjects = [...new Set([...draft.subjects, ...(options.data?.subjects ?? [])])].toSorted()
	if (subjects.length === 0) return null
	return (
		<fieldset className="flex flex-col gap-2">
			<legend className="pb-1.5 text-sm font-medium">{copy.subjects}</legend>
			<div className="flex max-h-32 flex-wrap gap-1.5 overflow-y-auto">
				{subjects.map((subject) => (
					<label
						key={subject}
						className="inline-flex cursor-pointer items-center rounded-md border px-2 py-0.5 font-data text-xs text-muted-foreground transition-colors select-none hover:text-foreground has-checked:border-foreground/60 has-checked:bg-accent has-checked:text-foreground has-focus-visible:ring-2 has-focus-visible:ring-ring"
					>
						<input
							type="checkbox"
							className="sr-only"
							checked={draft.subjects.includes(subject)}
							onChange={(event) =>
								onChange({
									subjects: event.target.checked
										? [...draft.subjects, subject]
										: draft.subjects.filter((one) => one !== subject),
								})
							}
						/>
						{subject}
					</label>
				))}
			</div>
			<p className="text-xs text-muted-foreground">{copy.subjectsHint}</p>
		</fieldset>
	)
}

const ReleaseFields = ({ draft, errorOf, onChange, onTouch }: FieldsProps) => (
	<>
		<div className={pair}>
			<ChoiceField
				label={copy.importance}
				value={IMPORTANCES.find((one) => one === draft.minImportance) ?? '3'}
				names={IMPORTANCE_NAMES}
				order={IMPORTANCES}
				onChange={(minImportance) => onChange({ minImportance })}
			/>
			<AmountField
				label={copy.lead}
				unit={copy.units.minutes}
				value={draft.leadMinutes}
				error={errorOf('leadMinutes')}
				onChange={(leadMinutes) => onChange({ leadMinutes })}
				onBlur={() => onTouch('leadMinutes')}
			/>
		</div>
		<SubjectChoice draft={draft} onChange={onChange} />
	</>
)

const ANY = 'any'
const LINE = 'line'
const VALUE = 'value'

const RuleFields = ({
	rule,
	set,
	error,
	onChange,
	onTouch,
}: {
	rule: LineRule
	set: LineSet
	error: string | undefined
	onChange: (rule: LineRule) => void
	onTouch: () => void
}) => {
	const targets = set.targets.filter(({ code }) => code !== rule.line.code)
	return (
		<>
			<div className={pair}>
				<Field label={copy.line}>
					{(control) => (
						<Select
							{...control}
							value={rule.line.code}
							onValueChange={(code) => {
								const line = set.lines.find((item) => item.code === code)
								if (!line) return
								const target = rule.target?.code === code ? undefined : rule.target
								onChange({ ...rule, line, target })
							}}
						>
							{set.lines.map((line) => (
								<option key={line.code} value={line.code}>
									{line.name}
								</option>
							))}
						</Select>
					)}
				</Field>
				<ChoiceField
					label={copy.lineDirection}
					value={rule.direction}
					names={copy.lineDirections}
					order={RULE_DIRECTIONS}
					onChange={(direction) => onChange({ ...rule, direction })}
				/>
			</div>
			<div className={pair}>
				<Field label={copy.lineTarget}>
					{(control) => (
						<Select
							{...control}
							value={rule.target?.code ?? VALUE}
							onValueChange={(code) =>
								onChange({
									...rule,
									target: targets.find((item) => item.code === code),
								})
							}
						>
							<option value={VALUE}>{copy.aValue}</option>
							{targets.map((target) => (
								<option key={target.code} value={target.code}>
									{target.name}
								</option>
							))}
						</Select>
					)}
				</Field>
				{!rule.target && (
					<Field label={copy.lineValue} error={error}>
						{(control) => (
							<Input
								{...control}
								inputMode="decimal"
								autoComplete="off"
								className="font-data"
								value={rule.value}
								onChange={(event) =>
									onChange({
										...rule,
										value: event.target.value.replace(',', '.'),
									})
								}
								onBlur={onTouch}
							/>
						)}
					</Field>
				)}
			</div>
		</>
	)
}

const sameParams = (
	left: ConditionOf<'indicator'>['params'],
	right: ConditionOf<'indicator'>['params'],
): boolean =>
	Object.keys(left).length === Object.keys(right).length &&
	Object.entries(left).every(([key, value]) => right[key] === value)

const IndicatorFields = ({ draft, indicators, errorOf, onChange, onTouch }: FieldsProps) => {
	const { indicator, rule } = draft
	const chosen =
		indicator &&
		indicators?.find(
			({ condition }) =>
				condition.scriptId === indicator.scriptId &&
				condition.source === indicator.source &&
				sameParams(condition.params, indicator.params),
		)
	if (indicator && !chosen) {
		const saved = conditionOf(draft)
		return (
			<div className="flex flex-col gap-1 text-sm">
				<p className="font-medium">{saved && conditionText(saved)}</p>
				<p className="text-xs text-muted-foreground">{copy.indicatorFixed}</p>
			</div>
		)
	}
	if (!indicators || !chosen)
		return <p className="text-sm text-muted-foreground">{copy.noIndicators}</p>
	const { lines, titles, condition } = chosen
	const pickEvent = (event: string) => {
		if (event === LINE) {
			onChange({ indicator: condition, rule: lines && firstRule(lines) })
			return
		}
		onChange({
			indicator: { ...condition, title: event === ANY ? undefined : event.slice(1) },
			rule: undefined,
		})
	}
	return (
		<>
			<div className={pair}>
				<Field label={copy.indicator} hint={chosen.hint}>
					{(control) => (
						<Select
							{...control}
							value={chosen.key}
							onValueChange={(key) => {
								const next = indicators.find((item) => item.key === key)
								if (next) onChange(pickIndicator(next))
							}}
						>
							{indicators.map((item) => (
								<option key={item.key} value={item.key}>
									{item.name}
								</option>
							))}
						</Select>
					)}
				</Field>
				<Field label={copy.indicatorEvent}>
					{(control) => (
						<Select
							{...control}
							value={rule ? LINE : indicator?.title ? `:${indicator.title}` : ANY}
							onValueChange={pickEvent}
						>
							{titles.length > 0 && <option value={ANY}>{copy.anyEvent}</option>}
							{titles.map((title) => (
								<option key={title} value={`:${title}`}>
									{title}
								</option>
							))}
							{lines && <option value={LINE}>{copy.lineEvent}</option>}
						</Select>
					)}
				</Field>
			</div>
			{rule && lines && (
				<RuleFields
					rule={rule}
					set={lines}
					error={errorOf('ruleValue')}
					onChange={(next) => onChange({ rule: next })}
					onTouch={() => onTouch('ruleValue')}
				/>
			)}
		</>
	)
}

export const ConditionFields = (props: FieldsProps) => {
	const { draft, errorOf, onChange, onTouch } = props
	switch (draft.kind) {
		case 'price':
			return <PriceFields {...props} />
		case 'move':
			return <MoveFields {...props} />
		case 'indicator':
			return <IndicatorFields {...props} />
		case 'signal':
			return (
				<div className={pair}>
					<ChoiceField
						label={copy.events}
						value={draft.events}
						names={copy.eventNames}
						order={EVENTS}
						onChange={(events) => onChange({ events })}
					/>
					<ChoiceField
						label={copy.side}
						value={draft.signalSide}
						names={copy.sides}
						order={SIDES}
						onChange={(signalSide) => onChange({ signalSide })}
					/>
				</div>
			)
		case 'release':
			return <ReleaseFields {...props} />
		case 'bias':
			return (
				<div className={pair}>
					<ChoiceField
						label={copy.turns}
						value={draft.turns}
						names={copy.turnNames}
						order={EITHER}
						onChange={(turns) => onChange({ turns })}
					/>
					<AmountField
						label={copy.strength}
						hint={copy.strengthHint}
						unit=""
						value={draft.strength}
						error={errorOf('strength')}
						onChange={(strength) => onChange({ strength: strength.replace(',', '.') })}
						onBlur={() => onTouch('strength')}
					/>
				</div>
			)
		case 'scan':
			return (
				<div className="flex flex-col gap-4">
					<div className="flex flex-col gap-1 text-sm">
						<span className="font-medium">{copy.list}</span>
						<span>{draft.list?.viewName}</span>
					</div>
					<ChoiceField
						label={copy.listChange}
						hint={copy.listHint}
						value={draft.listChange}
						names={copy.listChanges}
						order={LIST_CHANGES}
						onChange={(listChange) => onChange({ listChange })}
					/>
				</div>
			)
		case 'silence':
			return (
				<AmountField
					label={copy.silent}
					hint={copy.silentHint}
					unit={copy.units.minutes}
					value={draft.silentMinutes}
					error={errorOf('silentMinutes')}
					onChange={(silentMinutes) => onChange({ silentMinutes })}
					onBlur={() => onTouch('silentMinutes')}
				/>
			)
	}
}
