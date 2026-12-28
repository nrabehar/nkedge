import { Button } from '@ui/button'
import { Status } from '@ui/status'

import type { JournalPosition } from '../api/journal-api'
import { journalCopy } from '../copy'
import { formatPrice } from '../engine/format'
import { priceOf } from '../engine/position-live'
import { useCloseTrade, useKeepOpen } from '../hooks/use-journal'
import { formatRelative } from '#/auth'

const copy = journalCopy.positions
const STALE_MS = 15 * 60_000

export const TouchedNotice = ({ position, now }: { position: JournalPosition; now: number }) => {
	const close = useCloseTrade()
	const keep = useKeepOpen()
	const { touched } = position
	if (!touched) return null
	const pending = close.isPending || keep.isPending
	return (
		<div
			aria-live="polite"
			className="flex flex-wrap items-center justify-between gap-x-6 gap-y-3 rounded-md bg-muted px-3 py-2.5 text-sm"
		>
			<p className="flex min-w-0 flex-col">
				<span className="font-medium">{copy.reached[touched.reason]}</span>
				<span className="text-muted-foreground">
					{copy.reachedAt(
						formatRelative(new Date(touched.at), now),
						formatPrice(touched.price, position.entryPrice),
					)}
				</span>
			</p>
			<span className="flex flex-wrap gap-2">
				<Button
					size="sm"
					disabled={pending}
					onClick={() =>
						close.mutate({
							id: position.id,
							exit: { price: touched.price, at: touched.at },
						})
					}
				>
					{copy.closeThere}
				</Button>
				<Button
					size="sm"
					variant="outline"
					disabled={pending}
					onClick={() => keep.mutate(position.id)}
				>
					{copy.keepOpen}
				</Button>
			</span>
		</div>
	)
}

const Economy = ({ position }: { position: JournalPosition }) => {
	const { economy } = position
	if (!economy?.proven || economy.effect === 'none') return null
	const helps = economy.effect === 'for'
	return (
		<Status level={helps ? 'success' : 'warning'}>
			<span className="text-foreground">{helps ? copy.economyFor : copy.economyAgainst}</span>
			{economy.drivers.length > 0 && (
				<span className="text-muted-foreground">
					{' '}
					({economy.drivers.slice(0, 2).join(', ')})
				</span>
			)}
		</Status>
	)
}

export const PositionNotes = ({ position, now }: { position: JournalPosition; now: number }) => {
	const [release, ...later] = position.releases
	const lines = [
		position.signal &&
			['withdrawn', 'cancelled', 'abandoned'].includes(position.signal.state) && (
				<Status key="signal" level="warning">
					<span className="text-foreground">{copy.signalGone}</span>
				</Status>
			),
		priceOf(position) === null && (
			<span key="price" className="text-muted-foreground">
				{copy.noPrice}
			</span>
		),
		priceOf(position) !== null && position.moneyPerPoint === null && (
			<Status key="rate" level="warning">
				<span className="text-foreground">
					{copy.noRate(position.quoteCurrency, position.currency)}
				</span>
			</Status>
		),
		position.priceAt !== null && now - Date.parse(position.priceAt) > STALE_MS && (
			<span key="stale" className="text-muted-foreground">
				{copy.stale(formatRelative(new Date(position.priceAt), now))}
			</span>
		),
		position.economy?.proven && position.economy.effect !== 'none' && (
			<Economy key="economy" position={position} />
		),
		release && (
			<Status key="release" level="warning">
				<span className="text-foreground">
					{copy.release(
						release.title,
						formatRelative(new Date(release.scheduledAt), now),
					)}
				</span>
				{later.length > 0 && (
					<span className="text-muted-foreground"> {copy.more(later.length)}</span>
				)}
			</Status>
		),
		!position.follow && priceOf(position) !== null && (
			<span key="follow" className="text-muted-foreground">
				{copy.notFollowed}
			</span>
		),
	].filter(Boolean)
	if (lines.length === 0) return null
	return <div className="flex flex-wrap gap-x-5 gap-y-1.5 text-xs">{lines}</div>
}
