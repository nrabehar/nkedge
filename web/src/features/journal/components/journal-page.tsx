import { useState } from 'react'

import { Button } from '@ui/button'
import { PageHeader, PageLoading, PageNotice, PageTabs, pageTab } from '@ui/page-layout'

import type { JournalAccount, JournalTrade } from '../api/journal-api'
import { journalCopy } from '../copy'
import { JOURNAL_TABS, type JournalSearch, type SearchPatch } from '../engine/page-search'
import type { TradeStart } from '../engine/trade-draft'
import { useJournalAccounts, useJournalSettings } from '../hooks/use-journal'
import { AccountForm } from './account-form'
import { AccountSwitcher } from './account-switcher'
import { AddTrade } from './add-trade'
import { ImportDialog } from './import-dialog'
import { LimitsForm } from './limits-form'
import { PositionsTab } from './positions-tab'
import { ResultsTab } from './results-tab'
import { TradeDrawer } from './trade-drawer'
import { TradeForm } from './trade-form'
import { TradesTab } from './trades-tab'

type Opened =
	| { kind: 'account'; account?: JournalAccount }
	| { kind: 'add'; start: TradeStart }
	| { kind: 'edit'; trade: JournalTrade }
	| { kind: 'import' }
	| { kind: 'limits' }

type JournalPageProps = {
	search: JournalSearch
	onChange: (patch: SearchPatch) => void
}

const busiest = (accounts: readonly JournalAccount[]): JournalAccount | undefined =>
	accounts.toSorted((a, b) => b.closedTrades - a.closedTrades)[0]

export const JournalPage = ({ search, onChange }: JournalPageProps) => {
	const [opened, setOpened] = useState<Opened>()
	const list = useJournalAccounts()
	const settings = useJournalSettings()
	const close = () => setOpened(undefined)
	const accounts = list.data ?? []
	const chosen = accounts.find(({ id }) => id === search.account)
	const only = accounts.length === 1 ? accounts[0] : undefined
	const account = chosen ?? only ?? (search.tab === 'results' ? busiest(accounts) : undefined)
	const scoped = { ...search, account: account?.id }
	const usable = accounts.some((item) => item.origin !== 'chart')
	const add = () =>
		setOpened({
			kind: 'add',
			start: account && account.origin !== 'chart' ? { accountId: account.id } : {},
		})
	const importTrades = () => setOpened(usable ? { kind: 'import' } : { kind: 'account' })

	return (
		<div className="flex flex-col gap-6">
			<PageHeader
				title={journalCopy.title}
				description={accounts.length === 0 ? undefined : journalCopy.description}
				meta={
					accounts.length > 0 && (
						<AccountSwitcher
							accounts={accounts}
							value={account?.id}
							allowAll={search.tab !== 'results'}
							onChange={(id) => onChange({ account: id })}
							onAdd={() => setOpened({ kind: 'account' })}
							onEdit={(item) => setOpened({ kind: 'account', account: item })}
						/>
					)
				}
				actions={
					accounts.length > 0 && (
						<>
							{settings.data && (
								<Button
									variant="ghost"
									onClick={() => setOpened({ kind: 'limits' })}
								>
									{journalCopy.limits}
								</Button>
							)}
							<Button variant="outline" onClick={importTrades}>
								{journalCopy.import}
							</Button>
							<Button onClick={add}>{journalCopy.add}</Button>
						</>
					)
				}
			/>
			{list.isPending && <PageLoading />}
			{list.isError && (
				<PageNotice
					action={
						<Button size="sm" variant="outline" onClick={() => void list.refetch()}>
							{journalCopy.retry}
						</Button>
					}
				>
					{journalCopy.failed}
				</PageNotice>
			)}
			{list.data?.length === 0 && (
				<PageNotice
					title={journalCopy.account.firstTitle}
					action={
						<Button onClick={() => setOpened({ kind: 'account' })}>
							{journalCopy.account.create}
						</Button>
					}
				>
					{journalCopy.account.first}
				</PageNotice>
			)}
			{accounts.length > 0 && (
				<>
					<PageTabs label={journalCopy.tabs.label}>
						{JOURNAL_TABS.map((tab) => (
							<button
								key={tab}
								type="button"
								aria-current={tab === search.tab ? 'page' : undefined}
								className={`cursor-pointer ${pageTab(tab === search.tab)}`}
								onClick={() => onChange({ tab })}
							>
								{journalCopy.tabs[tab]}
							</button>
						))}
					</PageTabs>
					{search.tab === 'positions' && (
						<PositionsTab
							accounts={accounts}
							account={account?.id}
							onOpen={(trade) => onChange({ trade })}
							onEdit={(trade) => setOpened({ kind: 'edit', trade })}
							onAdd={add}
						/>
					)}
					{search.tab === 'trades' && (
						<TradesTab
							search={scoped}
							onChange={onChange}
							onAdd={add}
							onImport={importTrades}
						/>
					)}
					{search.tab === 'results' && account && (
						<ResultsTab
							account={account}
							period={search.period}
							onPeriod={(period) => onChange({ period })}
						/>
					)}
				</>
			)}
			{search.trade && (
				<TradeDrawer
					key={search.trade}
					id={search.trade}
					onClose={() => onChange({ trade: undefined })}
				/>
			)}
			{opened?.kind === 'account' && (
				<AccountForm
					account={opened.account}
					onSaved={(stored) => onChange({ account: stored.id })}
					onDeleted={() => onChange({ account: undefined })}
					onClose={close}
				/>
			)}
			{opened?.kind === 'add' && <AddTrade start={opened.start} onClose={close} />}
			{opened?.kind === 'edit' && (
				<TradeForm accounts={accounts} trade={opened.trade} onClose={close} />
			)}
			{opened?.kind === 'import' && (
				<ImportDialog accounts={accounts} account={account?.id} onClose={close} />
			)}
			{opened?.kind === 'limits' && settings.data && (
				<LimitsForm settings={settings.data} onClose={close} />
			)}
		</div>
	)
}
