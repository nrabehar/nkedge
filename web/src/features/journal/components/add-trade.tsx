import { useRef } from 'react'

import type { JournalTrade } from '../api/journal-api'
import type { TradeStart } from '../engine/trade-draft'
import { useJournalAccounts } from '../hooks/use-journal'
import { AccountForm } from './account-form'
import { TradeForm } from './trade-form'

type AddTradeProps = {
	start?: TradeStart
	onSaved?: (trade: JournalTrade) => void
	onClose: () => void
}

export const AddTrade = ({ start = {}, onSaved, onClose }: AddTradeProps) => {
	const accounts = useJournalAccounts()
	const created = useRef(false)
	if (!accounts.data) return null
	if (accounts.data.some((account) => !account.archived && account.origin !== 'chart'))
		return (
			<TradeForm
				accounts={accounts.data}
				start={start}
				onClose={onClose}
				{...(onSaved ? { onSaved } : {})}
			/>
		)
	return (
		<AccountForm
			onSaved={() => {
				created.current = true
			}}
			onClose={() => {
				if (!created.current) onClose()
			}}
		/>
	)
}
