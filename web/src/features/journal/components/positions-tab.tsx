import { useState } from 'react'

import { useNow } from '$/use-now'
import { Button } from '@ui/button'
import { PageLoading, PageNotice, PageSection } from '@ui/page-layout'

import type { JournalAccount, JournalPosition } from '../api/journal-api'
import { journalCopy } from '../copy'
import { priceOf, withQuote } from '../engine/position-live'
import { useJournalPositions, useTradeContext } from '../hooks/use-journal'
import { useLiveQuotes } from '../hooks/use-live-quotes'
import { CloseForm } from './close-form'
import { OpenSummary } from './open-summary'
import { PositionRow } from './position-row'

const copy = journalCopy.positions

type PositionsTabProps = {
	accounts: readonly JournalAccount[]
	account: string | undefined
	onOpen: (id: string) => void
	onEdit: (position: JournalPosition) => void
	onAdd: () => void
}

type AccountPositionsProps = Pick<PositionsTabProps, 'onOpen' | 'onEdit'> & {
	account: JournalAccount
	named: boolean
	positions: readonly JournalPosition[]
	now: number
	onClose: (position: JournalPosition) => void
}

const AccountPositions = ({
	account,
	named,
	positions,
	now,
	onOpen,
	onEdit,
	onClose,
}: AccountPositionsProps) => {
	const context = useTradeContext(account.id)
	return (
		<PageSection title={named ? account.name : copy.title}>
			<OpenSummary positions={positions} currency={account.currency} context={context.data} />
			<ul className="mt-2 divide-y border-t">
				{positions.map((position) => (
					<PositionRow
						key={position.id}
						position={position}
						now={now}
						managed={account.origin !== 'chart'}
						onOpen={() => onOpen(position.id)}
						onEdit={() => onEdit(position)}
						onClose={() => onClose(position)}
					/>
				))}
			</ul>
		</PageSection>
	)
}

export const PositionsTab = ({ accounts, account, onOpen, onEdit, onAdd }: PositionsTabProps) => {
	const now = useNow(30_000)
	const positions = useJournalPositions(account ? { account } : {})
	const [closing, setClosing] = useState<JournalPosition>()
	const quotes = useLiveQuotes(
		(positions.data ?? []).flatMap((position) => position.instrumentId ?? []),
	)
	if (positions.isPending) return <PageLoading />
	if (!positions.data)
		return (
			<PageNotice
				action={
					<Button size="sm" variant="outline" onClick={() => void positions.refetch()}>
						{journalCopy.retry}
					</Button>
				}
			>
				{journalCopy.failed}
			</PageNotice>
		)
	const live = positions.data.map((position) => withQuote(position, quotes))
	const groups = accounts.flatMap((item) => {
		const own = live.filter((position) => position.accountId === item.id)
		return own.length === 0 ? [] : [{ account: item, positions: own }]
	})
	if (groups.length === 0)
		return (
			<PageNotice
				title={copy.empty}
				action={<Button onClick={onAdd}>{journalCopy.add}</Button>}
			>
				{copy.emptyHint}
			</PageNotice>
		)
	return (
		<>
			{groups.map((group) => (
				<AccountPositions
					key={group.account.id}
					{...group}
					named={groups.length > 1}
					now={now}
					onOpen={onOpen}
					onEdit={onEdit}
					onClose={setClosing}
				/>
			))}
			{closing && (
				<CloseForm
					trade={closing}
					price={priceOf(live.find(({ id }) => id === closing.id) ?? closing)}
					moneyPerPoint={closing.moneyPerPoint}
					onClose={() => setClosing(undefined)}
				/>
			)}
		</>
	)
}
