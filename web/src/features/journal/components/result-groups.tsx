import { useMemo, useState } from 'react'

import { cn } from '$/cn'
import { Button } from '@ui/button'
import { PageSection } from '@ui/page-layout'
import { Select } from '@ui/select'
import { Segmented } from '@ui/segmented'

import type { ResultRow } from '../api/journal-api'
import { journalCopy } from '../copy'
import { formatMoney, formatShare, toneOf } from '../engine/format'
import { groupName } from '../engine/group-name'
import { breakdown, BREAKDOWNS, type Breakdown, type GroupRow } from '../engine/results'

const copy = journalCopy.results
const FIRST_ROWS = 10
const FEW = 5

const OPTIONS = BREAKDOWNS.map((value) => ({ value, label: copy.breakdowns[value] }))

type Scale = { zero: number; span: number }

const scaleOf = (groups: readonly GroupRow[]): Scale => {
	const nets = groups.map((group) => group.net)
	const low = Math.min(0, ...nets)
	const span = Math.max(0, ...nets) - low || 1
	return { zero: (-low / span) * 100, span }
}

const Bar = ({ net, scale }: { net: number; scale: Scale }) => {
	const width = (Math.abs(net) / scale.span) * 100
	return (
		<span aria-hidden="true" className="relative block h-3">
			<span
				className={cn(
					'absolute inset-y-0',
					net >= 0 ? 'rounded-r-sm bg-up' : 'rounded-l-sm bg-down',
				)}
				style={{
					left: `${net >= 0 ? scale.zero : scale.zero - width}%`,
					width: `${width}%`,
				}}
			/>
			<span
				className="absolute -inset-y-1 w-px bg-muted-foreground/60"
				style={{ left: `${scale.zero}%` }}
			/>
		</span>
	)
}

const Row = ({
	group,
	by,
	scale,
	currency,
}: {
	group: GroupRow
	by: Breakdown
	scale: Scale
	currency: string
}) => (
	<li className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-x-6 gap-y-1 py-2 text-sm sm:grid-cols-[11rem_minmax(0,1fr)_8rem]">
		<span className="flex min-w-0 flex-col">
			<span className="truncate font-medium" title={groupName(by, group.key)}>
				{groupName(by, group.key)}
			</span>
			<span className="text-xs text-muted-foreground tabular-nums">
				{copy.groupTrades(group.trades, formatShare((group.wins / group.trades) * 100, 0))}
				{group.trades < FEW && `, ${copy.few}`}
			</span>
		</span>
		<span
			className={cn(
				group.trades < FEW && 'opacity-50',
				'max-sm:order-last max-sm:col-span-2',
			)}
		>
			<Bar net={group.net} scale={scale} />
		</span>
		<span className={cn('text-right font-data tabular-nums', toneOf(group.net))}>
			{formatMoney(group.net, currency, { signed: true })}
		</span>
	</li>
)

export const ResultGroups = ({
	rows,
	currency,
}: {
	rows: readonly ResultRow[]
	currency: string
}) => {
	const [by, setBy] = useState<Breakdown>('market')
	const [all, setAll] = useState(false)
	const groups = useMemo(() => breakdown(rows, by), [rows, by])
	const scale = scaleOf(groups)
	const cut = !all && by !== 'hour' && groups.length > FIRST_ROWS
	const change = (value: Breakdown) => {
		setBy(value)
		setAll(false)
	}
	return (
		<PageSection
			title={copy.where}
			actions={
				<>
					<Segmented
						label={copy.by}
						value={by}
						options={OPTIONS}
						onChange={change}
						className="max-sm:hidden"
					/>
					<Select
						aria-label={copy.by}
						value={by}
						className="w-36 sm:hidden"
						onValueChange={(value) =>
							change(BREAKDOWNS.find((item) => item === value) ?? 'market')
						}
					>
						{OPTIONS.map(({ value, label }) => (
							<option key={value} value={value}>
								{label}
							</option>
						))}
					</Select>
				</>
			}
		>
			<ul className="divide-y">
				{(cut ? groups.slice(0, FIRST_ROWS) : groups).map((group) => (
					<Row key={group.key} group={group} by={by} scale={scale} currency={currency} />
				))}
			</ul>
			{by === 'tag' && <p className="text-xs text-muted-foreground">{copy.tagNote}</p>}
			{cut && (
				<Button
					size="sm"
					variant="outline"
					className="self-start"
					onClick={() => setAll(true)}
				>
					{copy.more(groups.length)}
				</Button>
			)}
		</PageSection>
	)
}
