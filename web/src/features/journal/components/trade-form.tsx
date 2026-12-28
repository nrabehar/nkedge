import { IconChevronRight } from '@tabler/icons-react'
import { useState } from 'react'

import { cn } from '$/cn'
import { useNow } from '$/use-now'
import { Field } from '@ui/field'
import { FormDialog } from '@ui/form-dialog'
import { Input } from '@ui/input'
import { Segmented } from '@ui/segmented'
import { Select } from '@ui/select'
import { Textarea } from '@ui/textarea'

import type { JournalAccount, JournalTrade, Side } from '../api/journal-api'
import { journalCopy } from '../copy'
import { formatPrice, formatShare, formatSize } from '../engine/format'
import { sizeForRisk } from '../engine/sizing'
import {
	draftOf,
	draftProblems,
	inputOf,
	isComplete,
	marketName,
	newDraft,
	OTHER_MARKET,
	patchOf,
	planOf,
	type DraftField,
	type TradeDraft,
	type TradeStart,
} from '../engine/trade-draft'
import {
	useAddTrade,
	useJournalMarkets,
	useJournalTags,
	useTradeContext,
	useUpdateTrade,
} from '../hooks/use-journal'
import { FieldAction, PriceField } from './price-field'
import { RiskCheck } from './risk-check'
import { TagsField, TradeExtraFields } from './trade-extra-fields'

const copy = journalCopy.form
const SIDE_OPTIONS = [
	{ value: 'long', label: journalCopy.side.long },
	{ value: 'short', label: journalCopy.side.short },
] as const satisfies readonly { value: Side; label: string }[]
const STATE_OPTIONS = [
	{ value: 'open', label: copy.open },
	{ value: 'past', label: copy.past },
] as const

const showOnMount = (node: HTMLElement | null) => node?.scrollIntoView({ block: 'nearest' })

type TradeFormProps = {
	accounts: readonly JournalAccount[]
	start?: TradeStart
	trade?: JournalTrade | undefined
	onSaved?: (trade: JournalTrade) => void
	onClose: () => void
}

const problemText = (
	draft: TradeDraft,
	problem: ReturnType<typeof draftProblems>[DraftField],
): string | undefined => {
	if (problem === undefined) return undefined
	return problem === 'stop' || problem === 'target'
		? copy.wrong[problem][draft.side]
		: copy.wrong[problem]
}

export const TradeForm = ({ accounts, start = {}, trade, onSaved, onClose }: TradeFormProps) => {
	const now = useNow(30_000)
	const usable = accounts.filter((account) => !account.archived && account.origin !== 'chart')
	const [initial] = useState<TradeDraft>(() =>
		trade ? draftOf(trade, new Date()) : newDraft(start, new Date()),
	)
	const [draft, setDraft] = useState(initial)
	const [accountId, setAccountId] = useState(
		trade?.accountId ?? start.accountId ?? usable[0]?.id ?? '',
	)
	const [more, setMore] = useState(false)
	const markets = useJournalMarkets()
	const tags = useJournalTags()
	const known = draft.market !== '' && draft.market !== OTHER_MARKET
	const context = useTradeContext(
		accountId,
		known ? draft.market : undefined,
		draft.quote || undefined,
	)
	const add = useAddTrade()
	const update = useUpdateTrade()
	const change = (patch: Partial<TradeDraft>) => setDraft((current) => ({ ...current, ...patch }))

	const data = context.data
	const plan = planOf(draft, data)
	const problems = draftProblems(draft, plan, now)
	if (trade) {
		if (problems.stop === 'stop') delete problems.stop
		if (problems.target === 'target') delete problems.target
	}
	const errorOf = (field: DraftField) => problemText(draft, problems[field])
	const complete = isComplete(draft, plan)
	const valid = complete && Object.keys(problems).length === 0 && accountId !== ''
	const live = data && (draft.side === 'long' ? data.ask : data.bid)
	const wanted = data?.settings.riskPercent
	const suggested =
		data && wanted !== undefined ? sizeForRisk(plan, data.balance, wanted) : undefined
	const expanded =
		more ||
		draft.market === OTHER_MARKET ||
		problems.units !== undefined ||
		problems.rate !== undefined ||
		problems.fees !== undefined ||
		(known && data !== undefined && (data.quoteCurrency === null || data.rate === null))

	const submit = () => {
		const done = {
			onSuccess: (stored: JournalTrade) => {
				onSaved?.(stored)
				onClose()
			},
		}
		if (trade) {
			const patch = patchOf(initial, draft, plan)
			if (Object.keys(patch).length === 0) onClose()
			else update.mutate({ id: trade.id, patch }, done)
			return
		}
		const body = inputOf(draft, plan, accountId, start)
		if (body) add.mutate(body, done)
	}

	return (
		<FormDialog
			title={trade ? copy.edit(trade.symbol) : copy.new}
			description={
				start.signal && !trade ? copy.signal(start.signal.model) : copy.description
			}
			size="lg"
			submitLabel={trade ? copy.save : copy.add}
			pendingLabel={copy.saving}
			pending={add.isPending || update.isPending}
			disabled={!valid}
			disabledReason={complete ? undefined : copy.missing}
			onSubmit={submit}
			onClose={onClose}
		>
			<div className="grid gap-x-8 gap-y-5 md:grid-cols-[minmax(0,1fr)_17rem]">
				<div className="flex min-w-0 flex-col gap-5">
					<div className="grid gap-x-6 gap-y-5 sm:grid-cols-2">
						{!trade && usable.length > 1 && (
							<Field label={journalCopy.account.label} className="sm:col-span-2">
								{(control) => (
									<Select
										{...control}
										aria-label={journalCopy.account.label}
										value={accountId}
										onValueChange={setAccountId}
									>
										{usable.map((account) => (
											<option key={account.id} value={account.id}>
												{`${account.name} (${account.currency})`}
											</option>
										))}
									</Select>
								)}
							</Field>
						)}
						{!trade && (
							<>
								<Field label={copy.market}>
									{(control) => (
										<Select
											{...control}
											aria-label={copy.market}
											value={draft.market}
											placeholder={copy.market}
											onValueChange={(market) =>
												change({ market, quote: '', rate: '', units: '' })
											}
										>
											{markets.data?.map((market) => (
												<option key={market.id} value={market.id}>
													{marketName(market)}
												</option>
											))}
											<option value={OTHER_MARKET}>{copy.otherMarket}</option>
										</Select>
									)}
								</Field>
								<div className="flex flex-col gap-1.5">
									<span className="text-sm font-medium">{copy.side}</span>
									<Segmented
										label={copy.side}
										value={draft.side}
										options={SIDE_OPTIONS}
										onChange={(side) => change({ side })}
									/>
								</div>
							</>
						)}
						{!trade && draft.market === OTHER_MARKET && (
							<Field
								label={copy.otherName}
								hint={copy.otherHint}
								className="sm:col-span-2"
							>
								{(control) => (
									<Input
										{...control}
										value={draft.symbol}
										maxLength={60}
										onChange={(event) => change({ symbol: event.target.value })}
									/>
								)}
							</Field>
						)}
						<PriceField
							label={copy.entry}
							value={draft.entry}
							error={errorOf('entry')}
							action={
								known &&
								!trade &&
								typeof live === 'number' && (
									<FieldAction onClick={() => change({ entry: String(live) })}>
										{copy.takeLive(formatPrice(live))}
									</FieldAction>
								)
							}
							onChange={(entry) => change({ entry })}
						/>
						<PriceField
							label={copy.stop}
							hint={copy.stopHint}
							value={draft.stop}
							error={errorOf('stop')}
							onChange={(stop) => change({ stop })}
						/>
						<PriceField
							label={copy.target}
							value={draft.target}
							error={errorOf('target')}
							onChange={(target) => change({ target })}
						/>
						<PriceField
							label={copy.size}
							value={draft.size}
							error={errorOf('size')}
							hint={
								suggested === undefined || wanted === undefined ? (
									plan.stop === undefined && copy.suggestNeeds
								) : (
									<FieldAction
										onClick={() => change({ size: String(suggested) })}
									>
										{copy.suggest(
											formatSize(suggested),
											formatShare(wanted, 2),
										)}
									</FieldAction>
								)
							}
							onChange={(size) => change({ size })}
						/>
						{!trade && (
							<div className="flex flex-col gap-1.5 sm:col-span-2">
								<span className="text-sm font-medium">{copy.state}</span>
								<Segmented
									label={copy.state}
									value={draft.closed ? 'past' : 'open'}
									options={STATE_OPTIONS}
									onChange={(state) => change({ closed: state === 'past' })}
									className="sm:max-w-72"
								/>
							</div>
						)}
						{(draft.closed || trade) && (
							<Field label={copy.openedAt} error={errorOf('openedAt')}>
								{(control) => (
									<Input
										{...control}
										type="datetime-local"
										value={draft.openedAt}
										onChange={(event) =>
											change({ openedAt: event.target.value })
										}
									/>
								)}
							</Field>
						)}
						{draft.closed && (
							<>
								<Field label={copy.closedAt} error={errorOf('closedAt')}>
									{(control) => (
										<Input
											{...control}
											type="datetime-local"
											value={draft.closedAt}
											onChange={(event) =>
												change({ closedAt: event.target.value })
											}
										/>
									)}
								</Field>
								<PriceField
									label={copy.exit}
									value={draft.exit}
									error={errorOf('exit')}
									onChange={(exit) => change({ exit })}
								/>
							</>
						)}
					</div>
					<TagsField
						value={draft.tags}
						known={tags.data ?? []}
						onChange={(value) => change({ tags: value })}
					/>
					{!trade && (
						<Field label={copy.notes}>
							{(control) => (
								<Textarea
									{...control}
									value={draft.notes}
									placeholder={copy.notesPlaceholder}
									className="min-h-16"
									onChange={(event) => change({ notes: event.target.value })}
								/>
							)}
						</Field>
					)}
					<button
						type="button"
						aria-expanded={expanded}
						onClick={() => setMore(!expanded)}
						className="flex w-fit items-center gap-1 rounded-sm text-sm text-muted-foreground outline-none hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring"
					>
						<IconChevronRight
							aria-hidden="true"
							className={cn(
								'size-4 transition-transform duration-150',
								expanded && 'rotate-90',
							)}
						/>
						{copy.more}
					</button>
					{expanded && (
						<div
							ref={more ? showOnMount : undefined}
							className="flex scroll-mb-5 flex-col gap-5"
						>
							<TradeExtraFields
								draft={draft}
								context={data}
								quoteRequired={draft.market === OTHER_MARKET}
								fromSignal={start.signal !== undefined || Boolean(trade?.signal)}
								errorOf={errorOf}
								onChange={change}
							/>
						</div>
					)}
				</div>
				{data && (
					<div className="md:sticky md:top-0 md:self-start">
						<RiskCheck
							plan={plan}
							context={
								trade
									? {
											...data,
											others: data.others.filter(
												(other) => other.tradeId !== trade.id,
											),
										}
									: data
							}
						/>
					</div>
				)}
			</div>
		</FormDialog>
	)
}
