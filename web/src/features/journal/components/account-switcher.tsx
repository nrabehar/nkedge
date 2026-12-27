import { IconPencil, IconPlus } from '@tabler/icons-react'

import { Button } from '@ui/button'
import { Select } from '@ui/select'

import type { JournalAccount } from '../api/journal-api'
import { journalCopy } from '../copy'
import { formatMoney } from '../engine/format'

const copy = journalCopy.account

type AccountSwitcherProps = {
	accounts: readonly JournalAccount[]
	value: string | undefined
	allowAll: boolean
	onChange: (id: string | undefined) => void
	onAdd: () => void
	onEdit: (account: JournalAccount) => void
}

export const AccountSwitcher = ({
	accounts,
	value,
	allowAll,
	onChange,
	onAdd,
	onEdit,
}: AccountSwitcherProps) => {
	const current = accounts.find((account) => account.id === value)
	return (
		<div className="flex min-w-0 flex-wrap items-center gap-x-1.5 gap-y-2 text-sm">
			{accounts.length > 1 ? (
				<Select
					aria-label={copy.label}
					value={value ?? ''}
					className="w-56"
					onValueChange={(id) => onChange(id || undefined)}
				>
					{allowAll && <option value="">{copy.all}</option>}
					{accounts.map((account) => (
						<option key={account.id} value={account.id}>
							{account.name}
						</option>
					))}
				</Select>
			) : (
				<span className="font-medium text-foreground">{current?.name}</span>
			)}
			{current && current.origin !== 'chart' && (
				<Button
					size="icon-sm"
					variant="ghost"
					aria-label={copy.edit}
					title={copy.edit}
					onClick={() => onEdit(current)}
				>
					<IconPencil />
				</Button>
			)}
			<Button
				size="icon-sm"
				variant="ghost"
				aria-label={copy.new}
				title={copy.new}
				onClick={onAdd}
			>
				<IconPlus />
			</Button>
			{current && (
				<span className="ml-1 flex flex-wrap items-baseline gap-x-2">
					<span className="font-data font-medium text-foreground tabular-nums">
						{formatMoney(current.balance, current.currency)}
					</span>
					<span>{current.kind === 'real' ? copy.real : copy.practice}</span>
					{current.origin === 'chart' && <span>{copy.chartHint}</span>}
				</span>
			)}
		</div>
	)
}
