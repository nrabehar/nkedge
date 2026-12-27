import { IconArrowDownRight, IconArrowUpRight, IconX } from '@tabler/icons-react'
import { Link } from '@tanstack/react-router'
import type { ReactNode } from 'react'

import { useCan } from '#/auth'
import { useNow } from '$/use-now'
import { Button } from '@ui/button'

import { factorName, fundamentalsCopy } from '../copy'
import { ageLabel, countdown } from '../engine/bias-format'
import { useBiasBoard, useInstrumentBias, useReleases } from '../hooks/use-fundamentals'
import { BiasDial } from './bias-dial'
import { FactorLedger } from './factor-ledger'
import { ReleaseList } from './release-list'
import { StrengthLadder } from './strength-ladder'

const copy = fundamentalsCopy.panel

const Heading = ({ children }: { children: ReactNode }) => (
	<h3 className="px-4 pt-5 pb-2 text-sm font-semibold">{children}</h3>
)

const Blackout = ({ title, until }: { title: string; until: string }) => {
	const now = useNow(1000)
	return (
		<output className="mx-4 my-3 flex items-center gap-2 border-l-2 border-warning bg-warning/10 px-2 py-1.5">
			<span className="text-xs font-medium">{copy.blackout}</span>
			<span className="min-w-0 flex-1 truncate text-xs text-muted-foreground">{title}</span>
			<span className="font-data text-xs tabular-nums">{countdown(until, now)}</span>
		</output>
	)
}

const DirectionIcon = ({ value }: { value: number }) =>
	value >= 0 ? (
		<IconArrowUpRight aria-label={copy.pushesUp} className="mt-0.5 size-4 shrink-0 text-up" />
	) : (
		<IconArrowDownRight
			aria-label={copy.pushesDown}
			className="mt-0.5 size-4 shrink-0 text-down"
		/>
	)

const Unproven = ({ pair, canCheck }: { pair: string; canCheck: boolean }) => (
	<div className="mx-4 mb-1 flex flex-col items-start gap-2 rounded-lg border bg-card p-4">
		<p className="font-medium">{copy.unproven.title(pair)}</p>
		<p className="text-sm text-pretty text-muted-foreground">{copy.unproven.text}</p>
		{canCheck && (
			<Button asChild size="sm" variant="outline" className="mt-1">
				<Link to="/admin/fundamentals" search={{ tab: 'bias', view: 'releases' }}>
					{copy.unproven.action}
				</Link>
			</Button>
		)}
	</div>
)

type BiasPanelProps = {
	instrumentId: string | undefined
	onClose: () => void
}

export const BiasPanel = ({ instrumentId, onClose }: BiasPanelProps) => {
	const now = useNow(30_000)
	const canCheck = useCan('manage_fundamentals')
	const board = useBiasBoard()
	const bias = useInstrumentBias(instrumentId)
	const legs = bias.data ? [bias.data.pair.base, bias.data.pair.quote] : []
	const releases = useReleases(legs)
	const gated = board.data
		? Object.values(board.data.weights).every((weight) => weight === 0)
		: false

	return (
		<aside
			aria-label={copy.title}
			className="flex h-full w-80 shrink-0 flex-col border-l bg-background"
		>
			<header className="flex items-center gap-3 px-4 pt-3 pb-2">
				<h2 className="font-semibold">{copy.title}</h2>
				{board.data?.computedAt && (
					<span className="text-xs text-muted-foreground tabular-nums">
						{new Date(board.data.computedAt).toLocaleTimeString(undefined, {
							hour: '2-digit',
							minute: '2-digit',
						})}
					</span>
				)}
				<Button
					variant="ghost"
					size="icon-xs"
					aria-label={copy.close}
					onClick={onClose}
					className="ml-auto"
				>
					<IconX />
				</Button>
			</header>
			<div className="flex-1 overflow-y-auto">
				{instrumentId === undefined && (
					<p className="px-3 py-6 text-xs text-muted-foreground">{copy.noInstrument}</p>
				)}
				{bias.isError && (
					<p className="px-3 py-6 text-xs text-muted-foreground">{copy.unmapped}</p>
				)}
				{bias.data && (
					<>
						{gated ? (
							<Unproven pair={legs.join(' / ')} canCheck={canCheck} />
						) : (
							<BiasDial bias={bias.data} />
						)}
						{bias.data.blackout && (
							<Blackout
								title={bias.data.blackout.title}
								until={bias.data.blackout.until}
							/>
						)}
						{!gated && <FactorLedger contributions={bias.data.contributions} />}
						{bias.data.drivers.length > 0 && (
							<>
								<Heading>{gated ? copy.news(legs) : copy.drivers}</Heading>
								<ul className="flex flex-col px-4">
									{bias.data.drivers.map((driver) => (
										<li
											key={`${driver.factor}-${driver.title}-${driver.at}`}
											className="flex gap-3 border-t py-2.5 first:border-t-0 first:pt-0"
										>
											<DirectionIcon value={driver.value} />
											<span className="flex min-w-0 flex-col">
												<span className="text-sm text-pretty">
													{driver.title}
												</span>
												<span className="text-xs text-muted-foreground">
													{factorName(driver.factor)},{' '}
													{ageLabel(driver.at, now)}
												</span>
											</span>
										</li>
									))}
								</ul>
							</>
						)}
						<Heading>{copy.releases}</Heading>
						<ReleaseList events={releases.data ?? []} now={now} />
					</>
				)}
				{board.data && !gated && board.data.subjects.length > 0 && (
					<>
						<Heading>{copy.strength}</Heading>
						<StrengthLadder board={board.data} highlight={legs} />
					</>
				)}
				{board.data && board.data.subjects.length === 0 && (
					<p className="px-3 py-6 text-xs text-muted-foreground">{copy.pending}</p>
				)}
				{board.isError && (
					<p className="px-3 py-6 text-xs text-destructive">{copy.failed}</p>
				)}
			</div>
		</aside>
	)
}
