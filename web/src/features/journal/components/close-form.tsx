import { useState } from 'react'

import { useNow } from '$/use-now'
import { Field } from '@ui/field'
import { FormDialog } from '@ui/form-dialog'
import { Input } from '@ui/input'

import type { JournalTrade, TradeExit } from '../api/journal-api'
import { journalCopy } from '../copy'
import { formatMoney, formatSize, isoFromInput, localInput, parseAmount } from '../engine/format'
import { directionOf } from '../engine/sizing'
import { useCloseTrade, useCorrectExit } from '../hooks/use-journal'
import { PriceField } from './price-field'

const copy = journalCopy.close
const wrong = journalCopy.form.wrong

type CloseFormProps = {
	trade: JournalTrade
	exit?: TradeExit | undefined
	price?: number | null | undefined
	moneyPerPoint?: number | null | undefined
	onClose: () => void
}

export const CloseForm = ({ trade, exit, price, moneyPerPoint, onClose }: CloseFormProps) => {
	const now = useNow(30_000)
	const largest = exit ? exit.size + trade.remaining : trade.remaining
	const [exitPrice, setExitPrice] = useState(String(exit?.price ?? price ?? ''))
	const [size, setSize] = useState(String(exit?.size ?? trade.remaining))
	const [at, setAt] = useState(() => localInput(exit ? new Date(exit.at) : new Date()))
	const [result, setResult] = useState('')
	const close = useCloseTrade()
	const correct = useCorrectExit()

	const closing = parseAmount(size)
	const paid = parseAmount(exitPrice)
	const money = parseAmount(result)
	const iso = isoFromInput(at)
	const sizeBad = closing === undefined || closing <= 0 || closing > largest * (1 + 1e-9)
	const priceBad = paid === undefined || paid <= 0
	const dateBad =
		iso === undefined ||
		Date.parse(iso) > now + 60_000 ||
		Date.parse(iso) < Math.floor(Date.parse(trade.entryAt) / 60_000) * 60_000
	const resultBad = result.trim() !== '' && money === undefined
	const perUnit = exit
		? exit.rate === null
			? null
			: exit.rate * trade.contractSize
		: typeof moneyPerPoint === 'number' && trade.remaining > 0
			? moneyPerPoint / trade.remaining
			: null
	const computed =
		perUnit === null || priceBad || sizeBad
			? null
			: directionOf(trade.side) * (paid - trade.entryPrice) * closing * perUnit

	const submit = () => {
		if (sizeBad || priceBad || dateBad || resultBad) return
		const stamp = Date.parse(iso) < Date.parse(trade.entryAt) ? trade.entryAt : iso
		const body = {
			price: paid,
			size: closing,
			at: stamp,
			...(money === undefined ? {} : { result: money }),
		}
		if (exit)
			correct.mutate({ id: trade.id, exitId: exit.id, patch: body }, { onSuccess: onClose })
		else close.mutate({ id: trade.id, exit: body }, { onSuccess: onClose })
	}

	return (
		<FormDialog
			title={exit ? copy.correct(trade.symbol) : copy.title(trade.symbol)}
			description={exit ? copy.correctDescription : copy.description}
			size="sm"
			submitLabel={
				exit ? copy.save : !sizeBad && closing < largest ? copy.submitPart : copy.submit
			}
			pendingLabel={journalCopy.form.saving}
			pending={close.isPending || correct.isPending}
			disabled={sizeBad || priceBad || dateBad || resultBad}
			onSubmit={submit}
			onClose={onClose}
		>
			<PriceField
				label={copy.price}
				value={exitPrice}
				focusFirst
				error={priceBad && exitPrice !== '' ? wrong.number : undefined}
				onChange={setExitPrice}
			/>
			<PriceField
				label={copy.size}
				hint={copy.sizeHint(formatSize(largest))}
				value={size}
				error={
					sizeBad
						? closing !== undefined && closing > largest
							? journalCopy.errors['exit_too_large']
							: wrong.number
						: undefined
				}
				onChange={setSize}
			/>
			<Field label={copy.at} error={dateBad ? wrong.date : undefined}>
				{(control) => (
					<Input
						{...control}
						type="datetime-local"
						value={at}
						onChange={(event) => setAt(event.target.value)}
					/>
				)}
			</Field>
			<PriceField
				label={copy.result}
				hint={
					perUnit === null
						? copy.resultUnknown
						: computed === null
							? copy.resultLater
							: copy.resultHint(
									formatMoney(computed, trade.currency, { signed: true }),
								)
				}
				value={result}
				error={resultBad ? wrong.number : undefined}
				onChange={setResult}
			/>
		</FormDialog>
	)
}
