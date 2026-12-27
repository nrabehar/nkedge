import { useState } from 'react'

import { ChoiceCards } from '@ui/choice-cards'
import { ConfirmButton } from '@ui/confirm-button'
import { Field } from '@ui/field'
import { FormDialog } from '@ui/form-dialog'
import { Input } from '@ui/input'
import { Select } from '@ui/select'

import type { JournalAccount } from '../api/journal-api'
import { journalCopy } from '../copy'
import { CURRENCIES } from '../engine/currencies'
import { parseAmount } from '../engine/format'
import { useDeleteAccount, useSaveAccount } from '../hooks/use-journal'

const copy = journalCopy.account

type AccountFormProps = {
	account?: JournalAccount | undefined
	onSaved?: (account: JournalAccount) => void
	onDeleted?: () => void
	onClose: () => void
}

export const AccountForm = ({ account, onSaved, onDeleted, onClose }: AccountFormProps) => {
	const [name, setName] = useState(account?.name ?? '')
	const [kind, setKind] = useState(account?.kind ?? 'real')
	const [currency, setCurrency] = useState(account?.currency ?? 'USD')
	const [balance, setBalance] = useState(account ? String(account.startingBalance) : '')
	const save = useSaveAccount()
	const remove = useDeleteAccount()
	const amount = parseAmount(balance)
	const used = account ? account.openTrades + account.closedTrades : 0
	const valid = name.trim() !== '' && amount !== undefined && amount >= 0

	const submit = () => {
		if (!valid) return
		save.mutate(
			{
				id: account?.id,
				body: { name: name.trim(), kind, currency, startingBalance: amount },
			},
			{
				onSuccess: (stored) => {
					onSaved?.(stored)
					onClose()
				},
			},
		)
	}

	return (
		<FormDialog
			title={account ? copy.editTitle(account.name) : copy.new}
			submitLabel={account ? copy.save : copy.create}
			pendingLabel={copy.saving}
			pending={save.isPending}
			disabled={!valid}
			disabledReason={copy.missing}
			onSubmit={submit}
			onClose={onClose}
			extraAction={
				account && (
					<ConfirmButton
						label={copy.delete}
						question={copy.deleteQuestion(used)}
						onConfirm={async () => {
							await remove.mutateAsync(account.id)
							onDeleted?.()
							onClose()
						}}
					/>
				)
			}
		>
			<Field label={copy.name} hint={copy.nameHint}>
				{(control) => (
					<Input
						{...control}
						value={name}
						maxLength={60}
						autoComplete="off"
						onChange={(event) => setName(event.target.value)}
					/>
				)}
			</Field>
			<ChoiceCards
				label={copy.kind}
				value={kind}
				onChange={setKind}
				options={[
					{ value: 'real', label: copy.real, hint: copy.realHint },
					{ value: 'practice', label: copy.practice, hint: copy.practiceHint },
				]}
			/>
			<div className="grid gap-x-6 gap-y-5 sm:grid-cols-2">
				<Field label={copy.balance} hint={copy.balanceHint}>
					{(control) => (
						<Input
							{...control}
							inputMode="decimal"
							value={balance}
							className="font-data"
							onChange={(event) => setBalance(event.target.value)}
						/>
					)}
				</Field>
				<Field label={copy.currency} hint={used > 0 ? copy.currencyLocked : undefined}>
					{(control) => (
						<Select
							{...control}
							aria-label={copy.currency}
							value={currency}
							disabled={used > 0}
							onValueChange={setCurrency}
						>
							{CURRENCIES.map((code) => (
								<option key={code} value={code}>
									{code}
								</option>
							))}
						</Select>
					)}
				</Field>
			</div>
		</FormDialog>
	)
}
