import { Field } from '@ui/field'
import { Input } from '@ui/input'
import { Select } from '@ui/select'
import { Switch } from '@ui/switch'

import type { TradeContext } from '../api/journal-api'
import { journalCopy } from '../copy'
import { CURRENCIES } from '../engine/currencies'
import type { DraftField, TradeDraft } from '../engine/trade-draft'
import { PriceField } from './price-field'

const copy = journalCopy.form

type TradeExtraFieldsProps = {
	draft: TradeDraft
	context: TradeContext | undefined
	quoteRequired: boolean
	fromSignal: boolean
	errorOf: (field: DraftField) => string | undefined
	onChange: (patch: Partial<TradeDraft>) => void
}

export const TradeExtraFields = ({
	draft,
	context,
	quoteRequired,
	fromSignal,
	errorOf,
	onChange,
}: TradeExtraFieldsProps) => {
	const quote = draft.quote || context?.quoteCurrency || ''
	const converted = context !== undefined && quote !== '' && quote !== context.currency
	const missingRate = converted && context.rate === null
	return (
		<>
			<div className="grid gap-x-6 gap-y-5 sm:grid-cols-2">
				<PriceField
					label={copy.units}
					hint={copy.unitsHint}
					value={draft.units || String(context?.contractSize ?? 1)}
					error={errorOf('units')}
					onChange={(units) => onChange({ units })}
				/>
				<Field label={copy.quote} hint={copy.quoteHint}>
					{(control) => (
						<Select
							{...control}
							aria-label={copy.quote}
							value={quote}
							placeholder={quoteRequired ? '' : quote}
							onValueChange={(value) => onChange({ quote: value })}
						>
							{CURRENCIES.map((code) => (
								<option key={code} value={code}>
									{code}
								</option>
							))}
						</Select>
					)}
				</Field>
				{converted && (
					<PriceField
						label={copy.rate(quote, context.currency)}
						hint={missingRate ? copy.rateNeeded : copy.rateHint}
						value={draft.rate}
						error={errorOf('rate')}
						onChange={(rate) => onChange({ rate })}
					/>
				)}
				<PriceField
					label={copy.fees}
					hint={copy.feesHint}
					value={draft.fees}
					error={errorOf('fees')}
					onChange={(fees) => onChange({ fees })}
				/>
			</div>
			{!draft.closed && draft.market !== 'other' && (
				<div className="flex items-start justify-between gap-6">
					<div className="flex flex-col gap-0.5">
						<span className="text-sm font-medium">{copy.follow}</span>
						<span className="text-xs leading-relaxed text-muted-foreground">
							{copy.followHint}
							{fromSignal && ` ${copy.followSignal}`}
						</span>
					</div>
					<Switch
						label={copy.follow}
						checked={draft.follow}
						onChange={(follow) => onChange({ follow })}
					/>
				</div>
			)}
		</>
	)
}

export const TagsField = ({
	value,
	known,
	onChange,
}: {
	value: string
	known: readonly string[]
	onChange: (value: string) => void
}) => {
	const used = new Set(value.split(',').map((tag) => tag.trim()))
	const offered = known.filter((tag) => !used.has(tag)).slice(0, 6)
	const append = (tag: string) => {
		const base = value.trim().replace(/,$/, '')
		onChange(base === '' ? tag : `${base}, ${tag}`)
	}
	return (
		<div className="flex flex-col gap-2">
			<Field label={copy.tags} hint={copy.tagsHint}>
				{(control) => (
					<Input
						{...control}
						value={value}
						autoComplete="off"
						onChange={(event) => onChange(event.target.value)}
					/>
				)}
			</Field>
			{offered.length > 0 && (
				<div className="flex flex-wrap gap-1.5">
					{offered.map((tag) => (
						<button
							key={tag}
							type="button"
							onClick={() => append(tag)}
							className="rounded-md border px-2 py-0.5 text-xs text-muted-foreground transition-colors outline-none hover:bg-accent hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring"
						>
							{tag}
						</button>
					))}
				</div>
			)}
		</div>
	)
}
