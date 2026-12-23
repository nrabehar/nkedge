import { Link } from '@tanstack/react-router'

import { cn } from '$/cn'

import type { AdminStorage } from '../api/admin-api'
import type { TargetGroup } from '../engine/collection'
import { formatBars, formatBytes, sizeOf } from '../engine/storage'
import { adminCopy as copy, fill } from '../copy'

const SHADES = ['bg-up/70', 'bg-up/45', 'bg-up/30', 'bg-up/20'] as const

export const StorageRibbon = ({
	groups,
	storage,
	query,
}: {
	groups: readonly TargetGroup[]
	storage: AdminStorage
	query: string
}) => {
	const sized = groups
		.map((group) => ({ group, ...sizeOf(group.targets) }))
		.filter((item) => item.bytes > 0)
		.toSorted((a, b) => b.bytes - a.bytes)
	const total = sized.reduce((sum, item) => sum + item.bytes, 0)

	return (
		<section
			aria-labelledby="storage-heading"
			className="grid gap-3 rounded-2xl border p-4 sm:grid-cols-[12rem_minmax(0,1fr)] sm:items-center sm:gap-5 sm:px-5"
		>
			<div className="flex flex-col gap-0.5">
				<h2
					id="storage-heading"
					className="font-mono text-[0.65rem] tracking-[0.14em] text-muted-foreground uppercase"
				>
					{copy.retention.heading}
				</h2>
				<p className="flex items-baseline gap-2 font-mono tabular-nums">
					<span className="text-2xl font-semibold">{formatBytes(storage.bytes)}</span>
					<span className="text-xs text-muted-foreground">
						{fill(copy.retention.bars, { count: formatBars(storage.bars) })}
					</span>
				</p>
			</div>
			{total > 0 && (
				<ul className="flex h-12 w-full gap-0.5 overflow-hidden rounded-lg">
					{sized.map(({ group, bytes, bars }, index) => {
						const budget = group.targets[0]?.budgetBytes ?? undefined
						const active = query.trim().toLowerCase() === group.symbol.toLowerCase()
						return (
							<li
								key={group.instrumentId}
								className="min-w-1"
								style={{ flexGrow: bytes, flexBasis: 0 }}
							>
								<Link
									to="/admin"
									search={(previous) => ({
										...previous,
										q: active ? undefined : group.symbol,
									})}
									aria-current={active ? 'true' : undefined}
									aria-label={fill(
										budget === undefined
											? copy.monitor.storageShare
											: copy.monitor.storageShareLimited,
										{
											symbol: group.symbol,
											bytes: formatBytes(bytes),
											max: budget === undefined ? '' : formatBytes(budget),
											bars: formatBars(bars),
											share: Math.round((bytes / total) * 100),
										},
									)}
									className={cn(
										'flex h-full flex-col justify-center overflow-hidden px-2 font-mono text-[0.65rem] leading-tight whitespace-nowrap text-foreground transition-[filter,box-shadow] outline-none hover:brightness-125 focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-inset',
										SHADES[Math.min(index, SHADES.length - 1)],
										active && 'shadow-[inset_0_-3px_0_var(--foreground)]',
									)}
								>
									<span aria-hidden="true" className="truncate font-semibold">
										{group.symbol}
									</span>
									<span
										aria-hidden="true"
										className="truncate text-foreground/70"
									>
										{formatBytes(bytes)}
										{budget !== undefined && ` / ${formatBytes(budget)}`}
									</span>
								</Link>
							</li>
						)
					})}
				</ul>
			)}
		</section>
	)
}
