import { useEffect, useRef, useState } from 'react'

import { cn } from '$/cn'

import { Button } from '@ui/button'
import { Input } from '@ui/input'
import { Select } from '@ui/select'

import { chartSettingsStore, useChartSettings } from '../state/chart-settings-store'
import { workbenchCopy } from '../copy'
import type { Prices, Rejection } from '../engine/paper'
import { allowedSides, outcomeOf, riskQuantity } from '../engine/paper-size'
import { formatPrice, priceDigits } from '../engine/format'
import type { PaperAccount, Side } from '../state/paper-schema'
import type { TicketIntent } from '../state/ticket-store'
import type { Ticket } from '../page/use-paper-actions'

import { RiskField, TicketOutcome } from './ticket-outcome'

type PaperTicketProps = {
	symbol: string | undefined
	last: number | undefined
	intent: TicketIntent | undefined
	suggested: number | undefined
	account: PaperAccount
	prices: Prices
	rejection: Rejection | undefined
	onSubmit: (ticket: Ticket) => void
}

const parse = (text: string): number | undefined => {
	const value = Number.parseFloat(text)
	return Number.isFinite(value) && value > 0 ? value : undefined
}

export const PaperTicket = ({
	symbol,
	last,
	intent,
	suggested,
	account,
	prices,
	rejection,
	onSubmit,
}: PaperTicketProps) => {
	const copy = workbenchCopy.paper
	const [kind, setKind] = useState<Ticket['kind']>('market')
	const settings = useChartSettings()
	const digits = settings.symbol.precision ?? priceDigits(last)
	const buttons = useRef<Partial<Record<Side, HTMLButtonElement | null>>>({})
	const chosen = intent?.side
	useEffect(() => {
		if (intent) buttons.current[intent.side]?.focus()
	}, [intent])
	const [typed, setTyped] = useState<string>()
	const [price, setPrice] = useState('')
	const [stop, setStop] = useState('')
	const [target, setTarget] = useState('')
	const [filled, setFilled] = useState<TicketIntent>()
	if (intent !== filled) {
		setFilled(intent)
		if (intent) setKind(intent.level?.kind ?? 'market')
		if (intent?.level) setPrice(intent.level.price.toFixed(digits))
		if (intent?.exits) {
			setStop(intent.exits.stop.toFixed(digits))
			setTarget(intent.exits.target.toFixed(digits))
			setTyped(undefined)
		}
	}
	const level = parse(price)
	const stopPrice = parse(stop)
	const targetPrice = parse(target)
	const entry = kind === 'market' ? last : level
	const percent = settings.trading.riskPercent
	const sized =
		entry === undefined || stopPrice === undefined
			? undefined
			: riskQuantity(account, prices, { entry, stop: stopPrice }, percent)
	const qty = typed ?? String(sized?.qty ?? suggested ?? '')
	const quantity = parse(qty)
	const allowed = allowedSides(entry, stopPrice, targetPrice)
	const outcome =
		entry === undefined || quantity === undefined || !(allowed.buy || allowed.sell)
			? undefined
			: outcomeOf(account, prices, {
					entry,
					qty: quantity,
					stop: stopPrice,
					target: targetPrice,
				})
	const ready =
		symbol !== undefined && quantity !== undefined && (kind === 'market' || level !== undefined)

	const send = (side: Ticket['side']) => {
		if (!ready || quantity === undefined) return
		onSubmit({
			side,
			qty: quantity,
			kind,
			price: level,
			stop: stopPrice,
			target: targetPrice,
		})
	}

	return (
		<div className="flex flex-wrap items-end gap-3 p-3">
			<div className="flex flex-col gap-1">
				<span className="text-xs text-muted-foreground">{copy.ticket.symbol}</span>
				<span className="flex h-8 items-center font-data text-sm">
					{symbol ?? '—'} {last === undefined ? '' : formatPrice(last, digits)}
				</span>
			</div>
			<label className="flex w-28 flex-col gap-1 text-xs text-muted-foreground">
				{copy.ticket.type}
				<Select
					value={kind}
					onValueChange={(value) => {
						const next = (['market', 'limit', 'stop'] as const).find(
							(item) => item === value,
						)
						if (next) setKind(next)
					}}
				>
					<option value="market">{copy.ticket.market}</option>
					<option value="limit">{copy.ticket.limit}</option>
					<option value="stop">{copy.ticket.stopOrder}</option>
				</Select>
			</label>
			<label className="flex w-28 flex-col gap-1 text-xs text-muted-foreground">
				{copy.ticket.quantity}
				<Input
					inputMode="decimal"
					value={qty}
					onChange={(event) => setTyped(event.target.value)}
				/>
			</label>
			{kind !== 'market' && (
				<label className="flex w-28 flex-col gap-1 text-xs text-muted-foreground">
					{copy.ticket.price}
					<Input
						inputMode="decimal"
						value={price}
						onChange={(event) => setPrice(event.target.value)}
					/>
				</label>
			)}
			<label className="flex w-28 flex-col gap-1 text-xs text-muted-foreground">
				{copy.ticket.stop}
				<Input
					inputMode="decimal"
					value={stop}
					onChange={(event) => setStop(event.target.value)}
				/>
			</label>
			<label className="flex w-28 flex-col gap-1 text-xs text-muted-foreground">
				{copy.ticket.target}
				<Input
					inputMode="decimal"
					value={target}
					onChange={(event) => setTarget(event.target.value)}
				/>
			</label>
			<RiskField
				value={percent}
				onChange={(riskPercent) => chartSettingsStore.patch('trading', { riskPercent })}
			/>
			<Button
				ref={(node) => {
					buttons.current.sell = node
				}}
				disabled={!ready || !allowed.sell}
				onClick={() => send('sell')}
				className={cn(
					'bg-down text-white hover:bg-down/90',
					chosen === 'sell' && 'ring-2 ring-down/40 ring-offset-2 ring-offset-card',
				)}
			>
				{copy.ticket.sell}
			</Button>
			<Button
				ref={(node) => {
					buttons.current.buy = node
				}}
				disabled={!ready || !allowed.buy}
				onClick={() => send('buy')}
				className={cn(
					'bg-up text-white hover:bg-up/90',
					chosen === 'buy' && 'ring-2 ring-up/40 ring-offset-2 ring-offset-card',
				)}
			>
				{copy.ticket.buy}
			</Button>
			<TicketOutcome
				outcome={outcome}
				currency={account.settings.currency}
				percent={percent}
				wrongSide={!allowed.buy && !allowed.sell}
				capped={typed === undefined && sized?.capped === true}
				onResize={
					typed !== undefined && sized !== undefined && quantity !== sized.qty
						? () => setTyped(undefined)
						: undefined
				}
			/>
			{rejection && (
				<p role="alert" className="text-sm text-down">
					{copy.rejections[rejection]}
				</p>
			)}
		</div>
	)
}
