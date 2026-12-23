import { IconPlayerPause, IconPlayerPlay } from '@tabler/icons-react'
import { Link } from '@tanstack/react-router'
import { useState } from 'react'
import type { ReactNode } from 'react'

import { cn } from '$/cn'
import { Button } from '@ui/button'
import { Dialog, DialogContent, DialogDescription, DialogTitle } from '@ui/dialog'

import type { AdminTarget } from '../api/admin-api'
import { coversAllHistory, formatDay, formatLag } from '../engine/collection'
import { cellId, fadeOf, formatChange, formatPrice, movementOf } from '../engine/signal'
import { useCloses } from '../hooks/use-admin'
import { adminCopy as copy, fill } from '../copy'
import { ConfirmButton } from './confirm-button'
import { StateBadge, StateDot } from './state-badge'
import { STATE_TONE } from './state-tone'
import { Trace } from './trace'

const BARS = 160

const Fact = ({ term, children }: { term: string; children: ReactNode }) => (
	<div className="flex flex-col gap-1 border-t pt-2">
		<dt className="font-mono text-[0.65rem] tracking-[0.14em] text-muted-foreground uppercase">
			{term}
		</dt>
		<dd className="font-mono text-sm tabular-nums">{children}</dd>
	</div>
)

type InspectorProps = {
	target: AdminTarget | undefined
	siblings: readonly AdminTarget[]
	sourceId: string | undefined
	step: number | undefined
	busy: boolean
	onClose: () => void
	onToggle: (target: AdminTarget) => void
	onDelete: (target: AdminTarget) => void
}

const Body = ({
	target,
	siblings,
	sourceId,
	step,
	busy,
	onToggle,
	onDelete,
}: Omit<InspectorProps, 'target' | 'onClose'> & { target: AdminTarget }) => {
	const closes = useCloses(target.instrumentId, target.resolution, BARS)
	const movement = closes.data ? movementOf(closes.data) : undefined

	return (
		<div className="flex min-h-0 flex-1 flex-col gap-6 overflow-y-auto p-5 sm:p-6">
			<header className="flex flex-col gap-2 pr-8">
				<p className="font-mono text-[0.65rem] tracking-[0.14em] text-muted-foreground uppercase">
					{sourceId ? (
						<Link
							to="/admin/sources/$sourceId"
							params={{ sourceId }}
							className="rounded-sm outline-none hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring"
						>
							{target.source}
						</Link>
					) : (
						target.source
					)}
				</p>
				<DialogTitle className="pr-0 font-mono text-3xl leading-none font-semibold tracking-tight">
					{target.symbol}
					<span className="text-muted-foreground"> · {target.resolution}</span>
				</DialogTitle>
				<div className="flex items-center gap-3">
					<StateBadge state={target.state} />
					<DialogDescription className="text-xs">
						{fill(copy.monitor.inspector.window, { count: BARS })}
					</DialogDescription>
				</div>
			</header>

			<figure className="graticule relative h-52 overflow-hidden rounded-xl border bg-background">
				<Trace
					values={closes.isError ? [] : closes.data}
					tone={STATE_TONE[target.state]}
					live={target.state === 'ok'}
					fade={fadeOf(target.lagSeconds, step)}
					className="absolute inset-x-3 inset-y-6"
				/>
				{movement && (
					<>
						<figcaption className="sr-only">
							{`${copy.monitor.inspector.high} ${formatPrice(movement.high)}, ${copy.monitor.inspector.low} ${formatPrice(movement.low)}`}
						</figcaption>
						<span
							aria-hidden="true"
							className="absolute top-1.5 left-2 font-mono text-[0.65rem] text-muted-foreground tabular-nums"
						>
							{formatPrice(movement.high)}
						</span>
						<span
							aria-hidden="true"
							className="absolute bottom-1.5 left-2 font-mono text-[0.65rem] text-muted-foreground tabular-nums"
						>
							{formatPrice(movement.low)}
						</span>
					</>
				)}
			</figure>

			<dl className="grid grid-cols-2 gap-x-6 gap-y-4">
				<Fact term={copy.monitor.inspector.last}>
					<span className="text-2xl">{movement ? formatPrice(movement.last) : '—'}</span>
				</Fact>
				<Fact term={copy.monitor.inspector.change}>
					<span
						className={cn(
							'text-2xl',
							movement && movement.ratio > 0 && 'text-up',
							movement && movement.ratio < 0 && 'text-down',
						)}
					>
						{movement ? formatChange(movement.ratio) : '—'}
					</span>
				</Fact>
				<Fact term={copy.monitor.inspector.from}>
					{coversAllHistory(target)
						? copy.monitor.inspector.allHistory
						: formatDay(target.coveredFrom)}
				</Fact>
				<Fact term={copy.monitor.inspector.to}>{formatDay(target.coveredTo)}</Fact>
				<Fact term={copy.monitor.inspector.lag}>
					{(target.lagSeconds ?? 0) < 60
						? copy.monitor.inspector.current
						: formatLag(target.lagSeconds)}
				</Fact>
				<Fact term={copy.monitor.inspector.status}>
					{target.enabled
						? copy.monitor.inspector.collecting
						: copy.monitor.inspector.paused}
				</Fact>
			</dl>

			{siblings.length > 0 && (
				<nav aria-label={copy.monitor.inspector.siblings} className="flex flex-col gap-2">
					<p className="font-mono text-[0.65rem] tracking-[0.14em] text-muted-foreground uppercase">
						{copy.monitor.inspector.siblings}
					</p>
					<ul className="flex flex-wrap gap-1.5">
						{siblings.map((sibling) => (
							<li key={sibling.id}>
								<Link
									to="/admin"
									search={(previous) => ({ ...previous, series: sibling.id })}
									replace
									className="inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 font-mono text-xs outline-none hover:border-foreground/30 focus-visible:ring-2 focus-visible:ring-ring"
								>
									<StateDot state={sibling.state} />
									{sibling.resolution}
									<span className="sr-only">
										{copy.monitor.states[sibling.state]}
									</span>
								</Link>
							</li>
						))}
					</ul>
				</nav>
			)}

			<div className="mt-auto flex flex-wrap gap-2 border-t pt-4">
				<Button
					variant="outline"
					size="sm"
					disabled={busy}
					onClick={() => onToggle(target)}
				>
					{target.enabled ? (
						<IconPlayerPause aria-hidden="true" />
					) : (
						<IconPlayerPlay aria-hidden="true" />
					)}
					{target.enabled ? copy.monitor.inspector.pause : copy.monitor.inspector.resume}
				</Button>
				<ConfirmButton label={copy.common.delete} onConfirm={() => onDelete(target)} />
			</div>
		</div>
	)
}

export const Inspector = ({ target, onClose, ...rest }: InspectorProps) => {
	const [held, setHeld] = useState(target)
	if (target && target !== held) setHeld(target)

	return (
		<Dialog open={target !== undefined} onOpenChange={(open) => !open && onClose()}>
			{held && (
				<DialogContent
					closeLabel={copy.monitor.inspector.close}
					onCloseAutoFocus={(event) => {
						event.preventDefault()
						document.getElementById(cellId(held.id))?.focus()
					}}
					className="top-0 right-0 left-auto flex h-dvh max-h-dvh w-[min(30rem,100vw)] translate-x-0 translate-y-0 gap-0 rounded-none border-l p-0 data-open:zoom-in-100 data-open:slide-in-from-right-8 data-closed:zoom-out-100 data-closed:slide-out-to-right-8 sm:rounded-l-2xl"
				>
					<Body target={held} {...rest} />
				</DialogContent>
			)}
		</Dialog>
	)
}
