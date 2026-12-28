import { Button } from '@ui/button'

import { cn } from '$/cn'

import { workbenchCopy } from '../copy'
import { formatSigned, trend } from '../engine/format-stats'
import type { Side } from '../state/paper-schema'

export type ReplayTradeProps = {
	result: number
	holding: boolean
	ready: boolean
	onTrade: (side: Side) => void
	onCloseAll: () => void
}

export const ReplayTrade = ({ result, holding, ready, onTrade, onCloseAll }: ReplayTradeProps) => {
	const copy = workbenchCopy.replay
	return (
		<div className="flex items-center gap-1 border-l pl-2">
			{holding ? (
				<Button size="sm" variant="outline" onClick={onCloseAll}>
					{copy.closeTrade}
				</Button>
			) : (
				<>
					<Button
						size="sm"
						disabled={!ready}
						onClick={() => onTrade('sell')}
						className="bg-down text-white hover:bg-down/90"
					>
						{copy.sell}
					</Button>
					<Button
						size="sm"
						disabled={!ready}
						onClick={() => onTrade('buy')}
						className="bg-up text-white hover:bg-up/90"
					>
						{copy.buy}
					</Button>
				</>
			)}
			<span
				title={copy.result}
				className={cn(
					'min-w-16 px-1 text-right font-data text-xs tabular-nums',
					trend(result),
				)}
			>
				<span className="sr-only">{copy.result} </span>
				{formatSigned(result)}
			</span>
		</div>
	)
}
