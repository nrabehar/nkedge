import { useState } from 'react'

import { Button } from '@ui/button'
import { Status } from '@ui/status'

import type { JournalTrade, TradeExit } from '../api/journal-api'
import { journalCopy } from '../copy'
import { formatMoney, formatPrice, formatSize, formatStamp, toneOf } from '../engine/format'
import { useReopenTrade } from '../hooks/use-journal'
import { CloseForm } from './close-form'

const copy = journalCopy.drawer

export const TradeExits = ({ trade, managed }: { trade: JournalTrade; managed: boolean }) => {
	const [correcting, setCorrecting] = useState<TradeExit>()
	const reopen = useReopenTrade()
	return (
		<>
			<ul className="flex flex-col divide-y">
				{trade.exits.map((exit) => (
					<li key={exit.id} className="flex flex-col gap-2 py-2.5 text-sm first:pt-0">
						<div className="flex items-baseline justify-between gap-4">
							<span>
								<span className="font-data font-medium tabular-nums">
									{formatSize(exit.size)} ×{' '}
									{formatPrice(exit.price, trade.entryPrice)}
								</span>{' '}
								<span className="text-muted-foreground">
									{copy.reason[exit.reason] ?? ''}
								</span>
							</span>
							<span className={`font-data tabular-nums ${toneOf(exit.result)}`}>
								{exit.result === null
									? journalCopy.none
									: formatMoney(exit.result, trade.currency, { signed: true })}
							</span>
						</div>
						<span className="text-xs text-muted-foreground">
							{formatStamp(exit.at)}
						</span>
						{exit.estimated && (
							<Status level="warning" className="items-start text-xs [&>svg]:mt-0.5">
								<span className="text-foreground">{copy.estimated}</span>
							</Status>
						)}
						{managed && (
							<div className="flex gap-2">
								<Button
									size="xs"
									variant="outline"
									onClick={() => setCorrecting(exit)}
								>
									{copy.correct}
								</Button>
								<Button
									size="xs"
									variant="ghost"
									disabled={reopen.isPending}
									title={copy.reopenQuestion}
									onClick={() => reopen.mutate({ id: trade.id, exitId: exit.id })}
								>
									{copy.reopen}
								</Button>
							</div>
						)}
					</li>
				))}
			</ul>
			{correcting && (
				<CloseForm
					trade={trade}
					exit={correcting}
					onClose={() => setCorrecting(undefined)}
				/>
			)}
		</>
	)
}
