import { useState } from 'react'

import { Button } from '@ui/button'
import { Input } from '@ui/input'
import { Select } from '@ui/select'

import { useChartSettings } from '../state/chart-settings-store'
import { workbenchCopy } from '../copy'
import type { Rejection } from '../engine/paper'
import type { Ticket } from '../page/use-paper-actions'

type PaperTicketProps = {
	symbol: string | undefined
	last: number | undefined
	rejection: Rejection | undefined
	onSubmit: (ticket: Ticket) => void
}

const parse = (text: string): number | undefined => {
	const value = Number.parseFloat(text)
	return Number.isFinite(value) && value > 0 ? value : undefined
}

export const PaperTicket = ({ symbol, last, rejection, onSubmit }: PaperTicketProps) => {
	const copy = workbenchCopy.paper
	const [kind, setKind] = useState<Ticket['kind']>('market')
	const orderSize = useChartSettings().trading.orderSize
	const [qty, setQty] = useState(() => String(orderSize))
	const [price, setPrice] = useState('')
	const [stop, setStop] = useState('')
	const [target, setTarget] = useState('')
	const quantity = parse(qty)
	const level = parse(price)
	const ready =
		symbol !== undefined && quantity !== undefined && (kind === 'market' || level !== undefined)

	const send = (side: Ticket['side']) => {
		if (!ready || quantity === undefined) return
		onSubmit({
			side,
			qty: quantity,
			kind,
			price: level,
			stop: parse(stop),
			target: parse(target),
		})
	}

	return (
		<div className="flex flex-wrap items-end gap-3 p-3">
			<div className="flex flex-col gap-1">
				<span className="text-xs text-muted-foreground">{copy.ticket.symbol}</span>
				<span className="flex h-8 items-center font-data text-sm">
					{symbol ?? '—'} {last === undefined ? '' : last.toFixed(5)}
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
					onChange={(event) => setQty(event.target.value)}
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
			<Button
				disabled={!ready}
				onClick={() => send('buy')}
				className="bg-up text-white hover:bg-up/90"
			>
				{copy.ticket.buy}
			</Button>
			<Button
				disabled={!ready}
				onClick={() => send('sell')}
				className="bg-down text-white hover:bg-down/90"
			>
				{copy.ticket.sell}
			</Button>
			{rejection && (
				<p role="alert" className="text-sm text-down">
					{copy.rejections[rejection]}
				</p>
			)}
		</div>
	)
}
