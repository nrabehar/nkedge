import { Status } from '@ui/status'

import type { ImportedTrade } from '../api/journal-api'
import { journalCopy } from '../copy'
import { formatPrice, formatSize, formatStamp } from '../engine/format'
import { SKIP_REASONS, type ParsedImport } from '../engine/import-trades'
import type { ImportCheck } from '../hooks/use-import'

const copy = journalCopy.importer
const SHOWN = 4
const NAMED = 6

const nameList = (names: readonly string[]): string =>
	names.length > NAMED
		? `${names.slice(0, NAMED).join(', ')}, ${journalCopy.positions.more(names.length - NAMED)}`
		: names.join(', ')

const Sample = ({ trades }: { trades: readonly ImportedTrade[] }) => (
	<div className="flex flex-col gap-1.5">
		<h3 className="text-sm font-medium">{copy.preview}</h3>
		<ul className="divide-y border-y text-sm">
			{trades.slice(0, SHOWN).map((trade, index) => (
				<li
					key={trade.externalId ?? index}
					className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-0.5 py-2"
				>
					<span>
						<span className="font-medium">{trade.symbol}</span>{' '}
						<span className={trade.side === 'long' ? 'text-up' : 'text-down'}>
							{journalCopy.side[trade.side]}
						</span>{' '}
						<span className="font-data tabular-nums">{formatSize(trade.size)}</span>
					</span>
					<span className="text-xs text-muted-foreground tabular-nums">
						{formatStamp(trade.entryAt)} · {formatPrice(trade.entryPrice)}
						{trade.exitAt && trade.exitPrice !== undefined && (
							<>
								{' → '}
								{formatStamp(trade.exitAt)} ·{' '}
								{formatPrice(trade.exitPrice, trade.entryPrice)}
							</>
						)}
					</span>
				</li>
			))}
		</ul>
	</div>
)

type ImportPreviewProps = {
	parsed: ParsedImport
	check: ImportCheck | undefined
	checking: boolean
}

export const ImportPreview = ({ parsed, check, checking }: ImportPreviewProps) => {
	const skipped = SKIP_REASONS.flatMap((reason) => {
		const count = parsed.skipped[reason]
		return count === undefined ? [] : [{ reason, count }]
	})
	return (
		<>
			{parsed.trades.length > 0 && <Sample trades={parsed.trades} />}
			<div aria-live="polite" className="flex flex-col gap-1.5 text-sm">
				{checking && <Status level="busy">{copy.checking}</Status>}
				{check && check.fresh > 0 && (
					<Status level="success">
						<span className="font-medium text-foreground">
							{copy.ready(check.fresh)}
						</span>
					</Status>
				)}
				{(check?.fresh === 0 || parsed.trades.length === 0) && (
					<Status level="warning">
						<span className="text-foreground">{copy.nothing}</span>
					</Status>
				)}
				{check && check.duplicates > 0 && (
					<p className="text-muted-foreground">{copy.duplicates(check.duplicates)}</p>
				)}
				{check && check.unmatched.length > 0 && (
					<p className="text-muted-foreground">
						{copy.unmatched(nameList(check.unmatched))}
					</p>
				)}
				{skipped.map(({ reason, count }) => (
					<p key={reason} className="text-muted-foreground">
						{copy.skips[reason](count)}
					</p>
				))}
			</div>
		</>
	)
}
