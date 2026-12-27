import { IconX } from '@tabler/icons-react'
import type { ReactNode } from 'react'

import { useNow } from '$/use-now'
import { Button } from '@ui/button'

import { factorName, fundamentalsCopy } from '../copy'
import { countdown } from '../engine/bias-format'
import { useBiasBoard, useInstrumentBias, useReleases } from '../hooks/use-fundamentals'
import { BiasDial } from './bias-dial'
import { FactorLedger } from './factor-ledger'
import { ReleaseList } from './release-list'
import { StrengthLadder } from './strength-ladder'

const copy = fundamentalsCopy.panel

const Heading = ({ children }: { children: ReactNode }) => (
	<h3 className="px-3 pt-3 pb-2 font-data text-[10px] font-semibold tracking-[0.16em] text-muted-foreground uppercase">
		{children}
	</h3>
)

const Blackout = ({ title, until }: { title: string; until: string }) => {
	const now = useNow(1000)
	return (
		<output className="mx-3 mb-3 flex items-center gap-2 border-l-2 border-warning bg-warning/10 px-2 py-1.5">
			<span className="text-xs font-medium">{copy.blackout}</span>
			<span className="min-w-0 flex-1 truncate text-xs text-muted-foreground">{title}</span>
			<span className="font-data text-xs tabular-nums">{countdown(until, now)}</span>
		</output>
	)
}

type BiasPanelProps = {
	instrumentId: string | undefined
	onClose: () => void
}

export const BiasPanel = ({ instrumentId, onClose }: BiasPanelProps) => {
	const now = useNow(30_000)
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
			<header className="flex items-center gap-3 px-3 pt-3 pb-2">
				<h2 className="font-data text-[11px] font-semibold tracking-[0.16em] uppercase">
					{copy.title}
				</h2>
				{board.data?.computedAt && (
					<span className="font-data text-[10px] text-muted-foreground tabular-nums">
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
						<BiasDial bias={bias.data} />
						{bias.data.blackout && (
							<Blackout
								title={bias.data.blackout.title}
								until={bias.data.blackout.until}
							/>
						)}
						{gated && (
							<p className="mx-3 mb-3 text-xs leading-relaxed text-muted-foreground">
								{copy.gated}
							</p>
						)}
						<FactorLedger contributions={bias.data.contributions} />
						{bias.data.drivers.length > 0 && (
							<>
								<Heading>{copy.drivers}</Heading>
								<ul className="flex flex-col gap-1 px-3 pb-3">
									{bias.data.drivers.map((driver) => (
										<li
											key={`${driver.factor}-${driver.title}-${driver.at}`}
											className="flex gap-2 text-xs"
										>
											<span
												className={
													driver.value >= 0 ? 'text-up' : 'text-down'
												}
											>
												{driver.value >= 0 ? '▲' : '▼'}
											</span>
											<span className="min-w-0 flex-1 truncate">
												{driver.title}
											</span>
											<span className="font-data text-[10px] text-muted-foreground">
												{factorName(driver.factor)}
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
				{board.data && board.data.subjects.length > 0 && (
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
